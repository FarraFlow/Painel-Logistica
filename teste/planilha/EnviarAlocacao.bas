Attribute VB_Name = "EnviarAlocacao"
'==============================================================================
' ENVIAR ALOCACAO  -  modulo independente (nao altera o PublicarPainel)
'------------------------------------------------------------------------------
' Envia ao Google os pedidos e os equipamentos ja alocados, SEM publicar as
' rotas. Le: Pedidos Farra, Pedidos BF, Entregas Farra, Entregas BF,
'      Chopeiras, Extratoras, Cilindros. Nao grava nada na planilha.
'
' COMO USAR
'   1) URL_ALOCACAO ja aponta para o Apps Script de TESTE.
'   2) Alt+F8 -> EnviarAlocacaoPainel -> Executar (ou associe a um botao).
'
' Os numeros de barril informados no painel nao sao apagados por este envio.
'==============================================================================
Option Explicit

Private Const URL_ALOCACAO As String = "https://script.google.com/macros/s/AKfycbykOwakp2ZMRKsj4q6UzYnLj0wLaZeDZay7y43FqxlxoMW5yiPc47nwun7rfO0tzESE/exec"

Private mSb As String

Public Sub EnviarAlocacaoPainel()
    Dim jPed As String, jQtd As String, jEq As String
    Dim nPed As Long, nEq As Long, resp As String
    Dim pedidos As Object

    If Left$(URL_ALOCACAO, 8) <> "https://" Then
        MsgBox "Cole a URL do Apps Script de teste em URL_ALOCACAO.", vbExclamation, "Enviar alocacao"
        Exit Sub
    End If
    On Error GoTo Falha
    Set pedidos = CreateObject("Scripting.Dictionary")

    mSb = LinhaJson(Array("Empresa", "Pedido", "Cliente", "Entrega", "Recolha", "Status", _
                          "CodProduto", "Produto", "Grupo", "Qtde", "Unidade"))
    nPed = LerPedidos("Pedidos Farra", pedidos) + LerPedidos("Pedidos BF", pedidos)
    jPed = "[" & mSb & "]"
    If nPed = 0 Then
        MsgBox "Nenhum pedido encontrado. Nada foi enviado.", vbExclamation, "Enviar alocacao"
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

    resp = Enviar("{""PEDIDOS"":" & jPed & ",""PED_QTD"":" & jQtd & ",""EQUIP_ALOC"":" & jEq & "}")
    If InStr(resp, """ok"":true") > 0 Then
        MsgBox "Alocacao enviada." & vbCrLf & vbCrLf & _
               "Pedidos: " & pedidos.Count & vbCrLf & _
               "Equipamentos alocados: " & nEq, vbInformation, "Enviar alocacao"
    Else
        MsgBox "O envio falhou. Resposta do Google:" & vbCrLf & Left$(resp, 300), vbExclamation, "Enviar alocacao"
    End If
    Exit Sub
Falha:
    MsgBox "Erro ao enviar: " & Err.Description, vbExclamation, "Enviar alocacao"
End Sub

' Pedidos Farra / Pedidos BF: cabecalho na linha 4, uma linha por item.
Private Function LerPedidos(ByVal nome As String, ByVal pedidos As Object) As Long
    Dim ws As Worksheet, r As Long, ult As Long, n As Long, ped As String
    Dim cEmp As Long, cPed As Long, cCli As Long, cEnt As Long, cRet As Long, cSta As Long
    Dim cCod As Long, cPro As Long, cGru As Long, cQtd As Long, cUni As Long
    Set ws = ThisWorkbook.Worksheets(nome)
    cEmp = Col(ws, 4, "Empresa"): cPed = Col(ws, 4, "N? Pedido")
    cCli = Col(ws, 4, "Cliente (Nome Fantasia*"): cEnt = Col(ws, 4, "Prev. Entrega")
    cRet = Col(ws, 4, "Prev. Retorno"): cSta = Col(ws, 4, "Status")
    cCod = Col(ws, 4, "C?d. Produto"): cPro = Col(ws, 4, "Produto")
    cGru = Col(ws, 4, "Grupo de Produto"): cQtd = Col(ws, 4, "Qtde.")
    cUni = Col(ws, 4, "Unidade")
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
    cPed = Col(ws, 2, "N? Pedido")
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
Private Function Col(ByVal ws As Worksheet, ByVal linha As Long, ByVal padrao As String) As Long
    Dim c As Long
    For c = 1 To ws.Cells(linha, ws.Columns.Count).End(xlToLeft).Column
        If Texto(ws.Cells(linha, c).Value) Like padrao Then Col = c: Exit Function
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
    http.SetTimeouts 60000, 60000, 60000, 120000
    http.Open "POST", URL_ALOCACAO, False
    http.SetRequestHeader "Content-Type", "application/json; charset=utf-8"
    http.Send corpo
    Enviar = http.ResponseText
End Function
