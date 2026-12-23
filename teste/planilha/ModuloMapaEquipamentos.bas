Attribute VB_Name = "ModuloMapaEquipamentos"
Option Explicit

' Apps Script que recebe as alocacoes (hoje: ambiente de TESTE).
Private Const URL_ALOCACAO As String = "https://script.google.com/macros/s/AKfycbykOwakp2ZMRKsj4q6UzYnLj0wLaZeDZay7y43FqxlxoMW5yiPc47nwun7rfO0tzESE/exec"

Private mSb As String

' ============================================================
'  MACRO - GerarMapaEquipamentos v3
'
'  Gera (ou atualiza) a aba "MAPA_EQUIP" com todos os pedidos
'  que possuem ao menos um equipamento alocado (colunas R-Z
'  da aba Equipamentos).
'
'  Colunas geradas:
'  A  = Nr Pedido
'  B  = Cliente
'  C  = Marca
'  D  = Entrega
'  E  = Recolha
'  F  = G1V (Chopeira A Gelo 1 Via)
'  G  = G2V (Chopeira A Gelo 2 Vias)
'  H  = E1V110 (Chopeira Eletrica 1 Via 110V)
'  I  = E2V110 (Chopeira Eletrica 2 Vias 110V)
'  J  = E1V220 (Chopeira Eletrica 1 Via 220V)
'  K  = E2V220 (Chopeira Eletrica 2 Vias 220V)
'  L  = E3V220 (Chopeira Eletrica 3 Vias 220V)
'  M  = EXT. (Extratora)
'  N  = CO2 (Cilindro)
'  O  = COPO FARRA 300ML        <- aba Entregas col X (24)
'  P  = COPO CHOPP IN 330ML     <- aba Entregas col Y (25)
'  Q  = COPO MISTURA 330ML      <- aba Entregas col Z (26)
'  R  = COPO NOSSO CHOPP 330ML  <- aba Entregas col AA (27)
'  S  = COPO BREW 300ML         <- aba Entregas col AB (28)
'  T  = COPO THREE MONKEYS 300ML<- aba Entregas col AC (29)
'  U  = CONF. (conferencia para ticar) <- ultima coluna
'
'  Novidade v2:
'  - Copos (O-T) lidos diretamente da aba Entregas pelo Nr Pedido.
'  - Valores de copos podem vir como texto ("50 UN", "100 UN", etc).
'    A funcao ExtrairNumero() extrai apenas os digitos antes de converter.
'  - Coluna CONF. no final (U).
'
'  Novidade v3:
'  - Ao terminar o mapa, envia pedidos e equipamentos alocados ao painel
'    (aba Barris). Vao TODOS os pedidos, tambem os que so tem barril e
'    por isso nao aparecem no mapa.
'  - Se o envio falhar, o mapa continua gerado e a mensagem avisa.
'  - Numeros de barril ja gravados no painel nao sao apagados.
'  - Para so reenviar, sem refazer o mapa: macro EnviarAlocacaoPainel.
' ============================================================

' ------------------------------------------------------------
'  Extrai o primeiro numero inteiro encontrado em uma string.
'  Exemplos: "50 UN" -> 50 | "100 UN" -> 100 | "0" -> 0 | "" -> 0
' ------------------------------------------------------------
Private Function ExtrairNumero(val As Variant) As Long
    Dim Txt As String
    Dim numStr As String
    Dim k As Integer
    Dim ch As String

    If IsNull(val) Or IsEmpty(val) Then
        ExtrairNumero = 0
        Exit Function
    End If

    Txt = Trim(CStr(val))
    numStr = ""

    For k = 1 To Len(Txt)
        ch = Mid(Txt, k, 1)
        If ch >= "0" And ch <= "9" Then
            numStr = numStr & ch
        ElseIf numStr <> "" Then
            ' Parou de ser digito: primeiro numero ja terminou
            Exit For
        End If
    Next k

    If numStr = "" Then
        ExtrairNumero = 0
    Else
        ExtrairNumero = CLng(numStr)
    End If
End Function

' ------------------------------------------------------------
'  Sub principal
' ------------------------------------------------------------
Sub GerarMapaEquipamentos()

    Dim wsEquip    As Worksheet
    Dim wsEntregas As Worksheet
    Dim wsMapa     As Worksheet
    Dim i          As Long
    Dim outRow     As Long

    On Error GoTo TrataErro

    Set wsEquip = ThisWorkbook.Sheets("Equipamentos")
    Set wsEntregas = ThisWorkbook.Sheets("Entregas")

    ' --- Cria ou limpa a aba MAPA_EQUIP ---
    On Error Resume Next
    Set wsMapa = ThisWorkbook.Sheets("MAPA_EQUIP")
    On Error GoTo TrataErro

    If wsMapa Is Nothing Then
        Set wsMapa = ThisWorkbook.Sheets.Add(After:=ThisWorkbook.Sheets(ThisWorkbook.Sheets.count))
        wsMapa.Name = "MAPA_EQUIP"
    Else
        wsMapa.Cells.ClearContents
        wsMapa.Cells.Interior.ColorIndex = xlNone
        wsMapa.Cells.Font.Bold = False
        wsMapa.Cells.Font.Color = RGB(0, 0, 0)
    End If

    Application.ScreenUpdating = False
    Application.EnableEvents = False

    Const DADOS_INICIO As Long = 9

    ' --- Colunas na aba Equipamentos ---
    Const COL_EQ_PEDIDO  As Long = 1   ' A
    Const COL_EQ_CLIENTE As Long = 2   ' B
    Const COL_EQ_MARCA   As Long = 3   ' C
    Const COL_EQ_ENTREGA As Long = 4   ' D
    Const COL_EQ_RECOLHA As Long = 5   ' E
    Const COL_EQ_PAT_INI As Long = 18  ' R = inicio patrimonios
    Const COL_EQ_PAT_FIM As Long = 26  ' Z = fim patrimonios

    ' --- Colunas de copos na aba Entregas ---
    Const COL_ENT_PEDIDO      As Long = 1   ' A = Nr Pedido
    Const COL_ENT_COPO_FARRA  As Long = 24  ' X
    Const COL_ENT_COPO_CHOPIN As Long = 25  ' Y
    Const COL_ENT_COPO_MISTU  As Long = 26  ' Z
    Const COL_ENT_COPO_NOSSO  As Long = 27  ' AA
    Const COL_ENT_COPO_BREW   As Long = 28  ' AB
    Const COL_ENT_COPO_THREE  As Long = 29  ' AC

    Dim ultimaEntregas As Long
    ultimaEntregas = wsEntregas.Cells(wsEntregas.Rows.count, COL_ENT_PEDIDO).End(xlUp).Row

    ' --- Colunas na aba MAPA_EQUIP ---
    Const COL_MP_PEDIDO      As Long = 1   ' A
    Const COL_MP_CLIENTE     As Long = 2   ' B
    Const COL_MP_MARCA       As Long = 3   ' C
    Const COL_MP_ENTREGA     As Long = 4   ' D
    Const COL_MP_RECOLHA     As Long = 5   ' E
    Const COL_MP_PAT_INI     As Long = 6   ' F = inicio patrimonios (R->F ... Z->N)
    Const COL_MP_COPO_FARRA  As Long = 15  ' O
    Const COL_MP_COPO_CHOPIN As Long = 16  ' P
    Const COL_MP_COPO_MISTU  As Long = 17  ' Q
    Const COL_MP_COPO_NOSSO  As Long = 18  ' R
    Const COL_MP_COPO_BREW   As Long = 19  ' S
    Const COL_MP_COPO_THREE  As Long = 20  ' T
    Const COL_MP_CONF        As Long = 21  ' U = ultima coluna
    Const COL_MP_LAST        As Long = 21  ' U

    Dim ultimaLinha As Long
    ultimaLinha = wsEquip.Cells(wsEquip.Rows.count, "A").End(xlUp).Row

    ' --- Cabecalho ---
    With wsMapa
        .Range("A1:U1").Merge
        .Cells(1, 1).Value = "MAPA DE EQUIPAMENTOS ALOCADOS"
        .Cells(1, 1).Font.Bold = True
        .Cells(1, 1).Font.Size = 14
        .Cells(1, 1).HorizontalAlignment = xlCenter
        .Cells(1, 1).Interior.Color = RGB(31, 78, 121)
        .Cells(1, 1).Font.Color = RGB(255, 255, 255)

        .Range("A2:U2").Merge
        .Cells(2, 1).Value = "Gerado em: " & Format(Now, "dd/mm/yyyy hh:mm")
        .Cells(2, 1).HorizontalAlignment = xlCenter
        .Cells(2, 1).Font.Italic = True
        .Cells(2, 1).Font.Color = RGB(89, 89, 89)

        Dim cabecalhos As Variant
        cabecalhos = Array("PEDIDO", "CLIENTE", "MARCA", "ENTREGA", "RECOLHA", _
                           "G1V", "G2V", "E1V110", "E2V110", "E1V220", "E2V220", "E3V220", _
                           "EXT.", "CO" & Chr(178), _
                           "COPO FARRA 300ML", "COPO CHOPP IN 330ML", "COPO MISTURA 330ML", _
                           "COPO NOSSO CHOPP 330ML", "COPO BREW 300ML", "COPO THREE MONKEYS 300ML", _
                           "CONF.")

        Dim c As Integer
        For c = 0 To UBound(cabecalhos)
            .Cells(3, c + 1).Value = cabecalhos(c)
            .Cells(3, c + 1).Font.Bold = True
            .Cells(3, c + 1).HorizontalAlignment = xlCenter
            .Cells(3, c + 1).Interior.Color = RGB(31, 78, 121)
            .Cells(3, c + 1).Font.Color = RGB(255, 255, 255)
        Next c
    End With

    outRow = 4

    ' --- Dados ---
    For i = DADOS_INICIO To ultimaLinha

        ' Verifica se ha ao menos um patrimonio alocado (R-Z)
        Dim temEquip As Boolean
        temEquip = False
        Dim col As Long
        For col = COL_EQ_PAT_INI To COL_EQ_PAT_FIM
            If Trim(CStr(wsEquip.Cells(i, col).Value)) <> "" Then
                temEquip = True
                Exit For
            End If
        Next col

        If Not temEquip Then GoTo ProximoPedido

        ' Preenche A-E
        wsMapa.Cells(outRow, COL_MP_PEDIDO).Value = wsEquip.Cells(i, COL_EQ_PEDIDO).Value
        wsMapa.Cells(outRow, COL_MP_CLIENTE).Value = wsEquip.Cells(i, COL_EQ_CLIENTE).Value
        wsMapa.Cells(outRow, COL_MP_MARCA).Value = wsEquip.Cells(i, COL_EQ_MARCA).Value

        If IsDate(wsEquip.Cells(i, COL_EQ_ENTREGA).Value) Then
            wsMapa.Cells(outRow, COL_MP_ENTREGA).Value = wsEquip.Cells(i, COL_EQ_ENTREGA).Value
            wsMapa.Cells(outRow, COL_MP_ENTREGA).NumberFormat = "dd/mm/yy"
        End If
        If IsDate(wsEquip.Cells(i, COL_EQ_RECOLHA).Value) Then
            wsMapa.Cells(outRow, COL_MP_RECOLHA).Value = wsEquip.Cells(i, COL_EQ_RECOLHA).Value
            wsMapa.Cells(outRow, COL_MP_RECOLHA).NumberFormat = "dd/mm/yy"
        End If

        ' Preenche patrimonios R-Z -> F-N
        Dim offset As Long
        offset = 0
        For col = COL_EQ_PAT_INI To COL_EQ_PAT_FIM
            Dim valPatr As String
            valPatr = Trim(CStr(wsEquip.Cells(i, col).Value))
            If valPatr <> "" Then
                wsMapa.Cells(outRow, COL_MP_PAT_INI + offset).NumberFormat = "@"
                wsMapa.Cells(outRow, COL_MP_PAT_INI + offset).Value = valPatr
            End If
            offset = offset + 1
        Next col

        ' --- Busca copos diretamente na aba Entregas pelo Nr Pedido ---
        Dim numeroPedido As Variant
        numeroPedido = wsEquip.Cells(i, COL_EQ_PEDIDO).Value

        Dim cellEntregas As Range
        Set cellEntregas = wsEntregas.Range( _
            wsEntregas.Cells(2, COL_ENT_PEDIDO), _
            wsEntregas.Cells(ultimaEntregas, COL_ENT_PEDIDO)) _
            .Find(What:=numeroPedido, LookIn:=xlValues, LookAt:=xlWhole)

        If Not cellEntregas Is Nothing Then
            Dim linhaEnt As Long
            linhaEnt = cellEntregas.Row
            Dim qtd As Long

            qtd = ExtrairNumero(wsEntregas.Cells(linhaEnt, COL_ENT_COPO_FARRA).Value)
            If qtd > 0 Then wsMapa.Cells(outRow, COL_MP_COPO_FARRA).Value = qtd

            qtd = ExtrairNumero(wsEntregas.Cells(linhaEnt, COL_ENT_COPO_CHOPIN).Value)
            If qtd > 0 Then wsMapa.Cells(outRow, COL_MP_COPO_CHOPIN).Value = qtd

            qtd = ExtrairNumero(wsEntregas.Cells(linhaEnt, COL_ENT_COPO_MISTU).Value)
            If qtd > 0 Then wsMapa.Cells(outRow, COL_MP_COPO_MISTU).Value = qtd

            qtd = ExtrairNumero(wsEntregas.Cells(linhaEnt, COL_ENT_COPO_NOSSO).Value)
            If qtd > 0 Then wsMapa.Cells(outRow, COL_MP_COPO_NOSSO).Value = qtd

            qtd = ExtrairNumero(wsEntregas.Cells(linhaEnt, COL_ENT_COPO_BREW).Value)
            If qtd > 0 Then wsMapa.Cells(outRow, COL_MP_COPO_BREW).Value = qtd

            qtd = ExtrairNumero(wsEntregas.Cells(linhaEnt, COL_ENT_COPO_THREE).Value)
            If qtd > 0 Then wsMapa.Cells(outRow, COL_MP_COPO_THREE).Value = qtd
        End If

        ' CONF. vazia - ultima coluna
        wsMapa.Cells(outRow, COL_MP_CONF).Value = ""

        ' Zebrado
        If (outRow Mod 2) = 0 Then
            wsMapa.Range(wsMapa.Cells(outRow, 1), wsMapa.Cells(outRow, COL_MP_LAST)).Interior.Color = RGB(217, 226, 243)
        End If

        ' Bordas
        With wsMapa.Range(wsMapa.Cells(outRow, 1), wsMapa.Cells(outRow, COL_MP_LAST)).Borders
            .LineStyle = xlContinuous
            .Color = RGB(180, 180, 180)
            .Weight = xlThin
        End With

        outRow = outRow + 1

ProximoPedido:
    Next i

    ' --- Bordas no cabecalho ---
    With wsMapa.Range(wsMapa.Cells(3, 1), wsMapa.Cells(3, COL_MP_LAST)).Borders
        .LineStyle = xlContinuous
        .Color = RGB(255, 255, 255)
        .Weight = xlThin
    End With

    ' --- Ajusta largura ---
    wsMapa.Columns("A:U").AutoFit
    wsMapa.Columns("B").ColumnWidth = 35
    wsMapa.Columns("U").ColumnWidth = 8

    ' --- Congela cabecalho ---
    wsMapa.Activate
    wsMapa.Rows("4:4").Select
    ActiveWindow.FreezePanes = True
    wsMapa.Range("A1").Select

    ' --- Total de pedidos ---
    Dim totalPedidos As Long
    totalPedidos = outRow - 4
    wsMapa.Cells(outRow + 1, 1).Value = "Total: " & totalPedidos & " pedido(s)"
    wsMapa.Cells(outRow + 1, 1).Font.Bold = True
    wsMapa.Cells(outRow + 1, 1).Font.Italic = True

    Application.EnableEvents = True
    Application.ScreenUpdating = True

    ' --- Envia as alocacoes ao painel (falha aqui nao desfaz o mapa) ---
    Dim envioOk As Boolean, envioMsg As String
    Application.StatusBar = "Enviando alocacoes ao painel..."
    envioOk = EnviarAlocacoes(envioMsg)
    Application.StatusBar = False

    MsgBox "Mapa gerado com sucesso! " & totalPedidos & " pedido(s) com equipamentos alocados." & _
           vbCrLf & vbCrLf & envioMsg, IIf(envioOk, vbInformation, vbExclamation)
    Exit Sub

TrataErro:
    Application.EnableEvents = True
    Application.ScreenUpdating = True
    MsgBox "Erro: " & Err.Description, vbCritical

End Sub

' ============================================================
'  ENVIO DAS ALOCACOES AO PAINEL
' ============================================================

' So reenvia, sem refazer o mapa.
Public Sub EnviarAlocacaoPainel()
    Dim ok As Boolean, msg As String
    ok = EnviarAlocacoes(msg)
    MsgBox msg, IIf(ok, vbInformation, vbExclamation), "Alocacoes"
End Sub

' Nunca interrompe quem chamou: devolve True/False e o texto para o usuario.
Private Function EnviarAlocacoes(ByRef msg As String) As Boolean
    Dim jPed As String, jQtd As String, jEq As String
    Dim nPed As Long, nEq As Long, resp As String
    Dim pedidos As Object

    On Error GoTo Falha
    Set pedidos = CreateObject("Scripting.Dictionary")

    mSb = LinhaJson(Array("Empresa", "Pedido", "Cliente", "Entrega", "Recolha", "Status", _
                          "CodProduto", "Produto", "Grupo", "Qtde", "Unidade"))
    nPed = LerPedidos("Pedidos Farra", pedidos) + LerPedidos("Pedidos BF", pedidos)
    jPed = "[" & mSb & "]"
    If nPed = 0 Then
        msg = "Alocacoes NAO enviadas ao painel: nenhum pedido encontrado."
        Exit Function
    End If

    mSb = LinhaJson(Array("Pedido", "B10", "B20", "B30", "B50", "CHOPEIRA", "EXTRATORA", "CILINDRO"))
    LerQuantidades "Entregas Farra", pedidos
    LerQuantidades "Entregas BF", pedidos
    jQtd = "[" & mSb & "]"

    mSb = LinhaJson(Array("Pedido", "Categoria", "Numero", "Descricao"))
    nEq = LerAlocados("Chopeiras", 2, "CHOPEIRA", 7, 1, 3, 4, pedidos)
    nEq = nEq + LerAlocados("Extratoras", 2, "EXTRATORA", 6, 1, 0, 3, pedidos)
    nEq = nEq + LerAlocados("Cilindros", 3, "CILINDRO", 4, 6, 0, 1, pedidos)
    jEq = "[" & mSb & "]"

    resp = Enviar("{""PEDIDOS"":" & jPed & ",""PED_QTD"":" & jQtd & ",""EQUIP_ALOC"":" & jEq & "}")
    If InStr(resp, """ok"":true") > 0 Then
        msg = "Alocacoes enviadas ao painel: " & pedidos.Count & " pedidos e " & nEq & " equipamentos."
        EnviarAlocacoes = True
    Else
        msg = "Alocacoes NAO enviadas ao painel. Resposta do Google: " & Left$(resp, 200)
    End If
    Exit Function
Falha:
    msg = "Alocacoes NAO enviadas ao painel: " & Err.Description & vbCrLf & _
          "Para tentar de novo, rode a macro EnviarAlocacaoPainel."
End Function

' Pedidos Farra / Pedidos BF: cabecalho na linha 4, uma linha por item.
Private Function LerPedidos(ByVal nome As String, ByVal pedidos As Object) As Long
    Dim ws As Worksheet, r As Long, ult As Long, n As Long, ped As String
    Dim cEmp As Long, cPed As Long, cCli As Long, cEnt As Long, cRet As Long, cSta As Long
    Dim cCod As Long, cPro As Long, cGru As Long, cQtd As Long, cUni As Long
    Set ws = ThisWorkbook.Worksheets(nome)
    cEmp = AchaColuna(ws, 4, "Empresa"): cPed = AchaColuna(ws, 4, "N? Pedido")
    cCli = AchaColuna(ws, 4, "Cliente (Nome Fantasia*"): cEnt = AchaColuna(ws, 4, "Prev. Entrega")
    cRet = AchaColuna(ws, 4, "Prev. Retorno"): cSta = AchaColuna(ws, 4, "Status")
    cCod = AchaColuna(ws, 4, "C?d. Produto"): cPro = AchaColuna(ws, 4, "Produto")
    cGru = AchaColuna(ws, 4, "Grupo de Produto"): cQtd = AchaColuna(ws, 4, "Qtde.")
    cUni = AchaColuna(ws, 4, "Unidade")
    ult = ws.Cells(ws.Rows.Count, cPed).End(xlUp).Row
    For r = 5 To ult
        ped = Texto(ws.Cells(r, cPed).Value)
        If ped <> "" And ped <> "0" Then
            pedidos(ped) = True
            mSb = mSb & "," & LinhaJson(Array(Texto(ws.Cells(r, cEmp).Value), ped, _
                Texto(ws.Cells(r, cCli).Value), DataIso(ws.Cells(r, cEnt).Value), _
                DataIso(ws.Cells(r, cRet).Value), Texto(ws.Cells(r, cSta).Value), _
                Texto(ws.Cells(r, cCod).Value), Texto(ws.Cells(r, cPro).Value), _
                Texto(ws.Cells(r, cGru).Value), Numero(ws.Cells(r, cQtd).Value), _
                Texto(ws.Cells(r, cUni).Value)))
            n = n + 1
        End If
    Next r
    LerPedidos = n
End Function

' Entregas Farra / Entregas BF: cabecalho na linha 2, uma linha por pedido.
Private Sub LerQuantidades(ByVal nome As String, ByVal pedidos As Object)
    Dim ws As Worksheet, r As Long, ult As Long, cPed As Long, ped As String
    Set ws = ThisWorkbook.Worksheets(nome)
    cPed = AchaColuna(ws, 2, "N? Pedido")
    ult = ws.Cells(ws.Rows.Count, cPed).End(xlUp).Row
    For r = 3 To ult
        ped = Texto(ws.Cells(r, cPed).Value)
        If pedidos.Exists(ped) Then
            mSb = mSb & "," & LinhaJson(Array(ped, _
                Soma(ws, r, "BARRIL 10L"), Soma(ws, r, "BARRIL 20L"), _
                Soma(ws, r, "BARRIL 30L"), Soma(ws, r, "BARRIL 50L"), _
                Soma(ws, r, "CHOPEIRA *"), Soma(ws, r, "EXTRATORA"), Soma(ws, r, "CILINDRO*")))
        End If
    Next r
End Sub

' Mesmas colunas usadas pelo PublicarPainel; so entra STATUS = ALOCADO.
Private Function LerAlocados(ByVal nome As String, ByVal primeira As Long, ByVal categoria As String, _
                             ByVal cPed As Long, ByVal cNum As Long, ByVal cDesc As Long, _
                             ByVal cSta As Long, ByVal pedidos As Object) As Long
    Dim ws As Worksheet, r As Long, ult As Long, n As Long, ped As String, desc As String
    Set ws = ThisWorkbook.Worksheets(nome)
    ult = ws.Cells(ws.Rows.Count, cPed).End(xlUp).Row
    For r = primeira To ult
        ped = Texto(ws.Cells(r, cPed).Value)
        If UCase$(Texto(ws.Cells(r, cSta).Value)) = "ALOCADO" And pedidos.Exists(ped) Then
            desc = ""
            If cDesc > 0 Then desc = Texto(ws.Cells(r, cDesc).Value)
            mSb = mSb & "," & LinhaJson(Array(ped, categoria, Texto(ws.Cells(r, cNum).Value), desc))
            n = n + 1
        End If
    Next r
    LerAlocados = n
End Function

' Acha a coluna pelo cabecalho. "?" cobre letras com acento.
Private Function AchaColuna(ByVal ws As Worksheet, ByVal linha As Long, ByVal padrao As String) As Long
    Dim c As Long
    For c = 1 To ws.Cells(linha, ws.Columns.Count).End(xlToLeft).Column
        If Texto(ws.Cells(linha, c).Value) Like padrao Then AchaColuna = c: Exit Function
    Next c
    Err.Raise vbObjectError + 1, , "Coluna '" & padrao & "' nao encontrada em " & ws.Name
End Function

Private Function Soma(ByVal ws As Worksheet, ByVal r As Long, ByVal padrao As String) As String
    Dim c As Long, t As Double
    For c = 1 To ws.Cells(2, ws.Columns.Count).End(xlToLeft).Column
        If Texto(ws.Cells(2, c).Value) Like padrao Then t = t + Val(Numero(ws.Cells(r, c).Value))
    Next c
    Soma = Trim$(Str$(t))
End Function

Private Function Texto(ByVal v As Variant) As String
    If IsError(v) Or IsNull(v) Or IsEmpty(v) Then Exit Function
    Texto = Trim$(CStr(v))
End Function

' Numero sempre com ponto decimal, em qualquer idioma do Excel.
Private Function Numero(ByVal v As Variant) As String
    Numero = "0"
    If IsError(v) Or IsNull(v) Or IsEmpty(v) Then Exit Function
    If IsNumeric(v) Then Numero = Trim$(Str$(CDbl(v)))
End Function

Private Function DataIso(ByVal v As Variant) As String
    If IsError(v) Or IsNull(v) Or IsEmpty(v) Then Exit Function
    If IsDate(v) Then
        If CDbl(CDate(v)) >= 1 Then DataIso = Format$(CDate(v), "yyyy-mm-dd")
    End If
End Function

Private Function LinhaJson(ByVal campos As Variant) As String
    Dim i As Long, s As String
    For i = LBound(campos) To UBound(campos)
        If i > LBound(campos) Then s = s & ","
        s = s & """" & Escapar(CStr(campos(i))) & """"
    Next i
    LinhaJson = "[" & s & "]"
End Function

Private Function Escapar(ByVal s As String) As String
    Dim i As Long
    s = Replace(s, "\", "\\")
    s = Replace(s, """", "\""")
    For i = 0 To 31
        s = Replace(s, Chr$(i), " ")
    Next i
    Escapar = s
End Function

Private Function Enviar(ByVal json As String) As String
    Dim http As Object, st As Object, corpo() As Byte
    Set st = CreateObject("ADODB.Stream")
    st.Type = 2: st.Charset = "utf-8": st.Open
    st.WriteText json
    st.Position = 0: st.Type = 1: st.Position = 3
    corpo = st.Read
    st.Close
    Set http = CreateObject("WinHttp.WinHttpRequest.5.1")
    http.SetTimeouts 10000, 10000, 30000, 60000
    http.Open "POST", URL_ALOCACAO, False
    http.SetRequestHeader "Content-Type", "application/json; charset=utf-8"
    http.Send corpo
    Enviar = http.ResponseText
End Function
