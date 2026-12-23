Attribute VB_Name = "EnviarAlocacao"
'==============================================================================
' ENVIAR ALOCACAO  -  modulo independente
'------------------------------------------------------------------------------
' Abre a mesma tela de dias do Publicar Painel e envia a aba Barris do painel
' os pedidos com entrega nos dias marcados, com os equipamentos ja alocados.
' Vao tambem os pedidos sem chopeira, extratora ou cilindro.
'
'  - Nao publica rotas e nao grava nada na planilha.
'  - Os dias nao marcados continuam no painel como estavam.
'  - Numeros de barril ja informados no painel nao sao apagados.
'  - Se um pedido mudou de dia, envie os dois dias.
'
' COMO USAR: Alt+F8 -> EnviarAlocacaoPainel (ou associe a um botao).
'
' DEPENDENCIAS (ja existem na planilha): frmRotasDiarias, gRotasSelecionadas
' e gRotasConfirmado.
'==============================================================================
Option Explicit

' Apps Script que recebe as alocacoes (hoje: ambiente de TESTE).
Private Const URL_ALOCACAO As String = "https://script.google.com/macros/s/AKfycbykOwakp2ZMRKsj4q6UzYnLj0wLaZeDZay7y43FqxlxoMW5yiPc47nwun7rfO0tzESE/exec"

Private mSb As String

Public Sub EnviarAlocacaoPainel()
    Dim dias As Object, pedidos As Object
    Dim jPed As String, jQtd As String, jEq As String
    Dim nEq As Long, resp As String, txtDias As String

    On Error GoTo Falha

    ' --- 1) Escolha dos dias ---
    gRotasConfirmado = False
    frmRotasDiarias.Caption = "Enviar pedidos para a aba Barris"
    frmRotasDiarias.Show
    Dim confirmado As Boolean: confirmado = gRotasConfirmado
    Unload frmRotasDiarias
    If Not confirmado Then Exit Sub
    Set dias = DiasMarcados()
    If dias.Count = 0 Then Exit Sub
    txtDias = Join(dias.Keys, ", ")

    ' --- 2) Leitura ---
    Set pedidos = CreateObject("Scripting.Dictionary")
    mSb = LinhaJson(Array("Empresa", "Pedido", "Cliente", "Entrega", "Recolha", "Status", _
                          "CodProduto", "Produto", "Grupo", "Qtde", "Unidade"))
    LerPedidos "Pedidos Farra", dias, pedidos
    LerPedidos "Pedidos BF", dias, pedidos
    jPed = "[" & mSb & "]"
    If pedidos.Count = 0 Then
        MsgBox "Nenhum pedido com entrega em: " & txtDias & "." & vbCrLf & _
               "Nada foi enviado.", vbExclamation, "Enviar alocacao"
        Exit Sub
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

    ' --- 3) Envio ---
    Application.StatusBar = "Enviando pedidos ao painel..."
    resp = Enviar("{""acao"":""enviar_dias"",""DIAS"":" & LinhaJson(dias.Keys) & _
                  ",""PEDIDOS"":" & jPed & ",""PED_QTD"":" & jQtd & ",""EQUIP_ALOC"":" & jEq & "}")
    Application.StatusBar = False

    If InStr(resp, """ok"":true") > 0 Then
        MsgBox "Pedidos enviados ao painel." & vbCrLf & vbCrLf & _
               "Dias: " & txtDias & vbCrLf & _
               "Pedidos: " & pedidos.Count & vbCrLf & _
               "Equipamentos alocados: " & nEq, vbInformation, "Enviar alocacao"
    ElseIf InStr(resp, "acao desconhecida") > 0 Then
        MsgBox "O Apps Script esta em uma versao antiga. Atualize Codigo.gs e Barris.gs " & _
               "e implante uma nova versao.", vbExclamation, "Enviar alocacao"
    Else
        MsgBox "O envio falhou. Resposta do Google:" & vbCrLf & Left$(resp, 300), vbExclamation, "Enviar alocacao"
    End If
    Exit Sub
Falha:
    Application.StatusBar = False
    MsgBox "Erro ao enviar: " & Err.Description, vbExclamation, "Enviar alocacao"
End Sub

' "seg", "ter", ... "sab" (com ou sem acento) -> SEG..DOM
Private Function DiasMarcados() As Object
    Dim d As Object, i As Long, k As String
    Set d = CreateObject("Scripting.Dictionary")
    For i = LBound(gRotasSelecionadas) To UBound(gRotasSelecionadas)
        k = UCase$(Trim$(gRotasSelecionadas(i)))
        If Left$(k, 1) = "S" And Right$(k, 1) = "B" Then k = "SAB"
        If k <> "" Then d(k) = True
    Next i
    Set DiasMarcados = d
End Function

' Pedidos Farra / Pedidos BF: cabecalho na linha 4, uma linha por item.
' So entram pedidos com Prev. Entrega em um dos dias marcados.
Private Function LerPedidos(ByVal nome As String, ByVal dias As Object, ByVal pedidos As Object) As Long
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
        If ped <> "" And ped <> "0" And dias.Exists(DiaDe(ws.Cells(r, cEnt).Value)) Then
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

' Data -> SEG..DOM. Vazio quando nao ha data.
Private Function DiaDe(ByVal v As Variant) As String
    If DataIso(v) = "" Then Exit Function
    DiaDe = Mid$("SEGTERQUAQUISEXSABDOM", (Weekday(CDate(v), vbMonday) - 1) * 3 + 1, 3)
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
