Attribute VB_Name = "ModPublicarPainelTeste"
'==============================================================================
' PUBLICAR PAINEL - VERSAO DE TESTE
'------------------------------------------------------------------------------
' Copia do PublicarPainel que publica SOMENTE no ambiente de teste:
'   https://farraflow.github.io/Painel-Logistica/teste/
' Nao grava no painel em uso.
'
'  - Usa a mesma tela de dias e publica so os dias marcados.
'  - Guarda os dados em abas proprias (TST_ROTAS, TST_EQUIP_DET, TST_EQUIP),
'    ocultas, sem mexer nas abas PUB_ do painel em uso.
'
' COMO USAR: Alt+F8 -> PublicarPainelTeste (ou associe a um botao).
' DEPENDENCIAS (ja existem na planilha): frmRotasDiarias, ClasseBotaoRotas,
' gRotasSelecionadas e gRotasConfirmado.
'==============================================================================
Option Explicit

' --- Colunas das abas ROTA_ (bloco comeca na coluna B) ---
Private Const COL_PEDIDO As Long = 2
Private Const COL_VENDEDOR As Long = 3
Private Const COL_OPERACAO As Long = 4
Private Const COL_EMPRESA As Long = 5
Private Const COL_LOCAL As Long = 6
Private Const COL_REGIAO As Long = 7
Private Const COL_CLIENTE As Long = 8
Private Const COL_HRPREVIO As Long = 9
Private Const COL_APARTIR As Long = 11
Private Const COL_EVENTO As Long = 12
Private Const COL_B10 As Long = 13
Private Const COL_B20 As Long = 14
Private Const COL_B30 As Long = 15
Private Const COL_B50 As Long = 16
Private Const COL_ENDERECO As Long = 27

' --- Controle_Equip ---
Private Const LINHA_DATAS As Long = 2
Private Const PRIMEIRA_LINHA_EQUIP As Long = 4

' --- Apps Script de TESTE (copia da planilha do Google) ---
Private Const URL_WEBAPP As String = "https://script.google.com/macros/s/AKfycbykOwakp2ZMRKsj4q6UzYnLj0wLaZeDZay7y43FqxlxoMW5yiPc47nwun7rfO0tzESE/exec"

'==============================================================================
' MACRO MESTRE
'==============================================================================
Public Sub PublicarPainelTeste()
    Dim nRotas As Long, nEquip As Long, nCtrl As Long

    ' --- 1) Selecao de rotas (reusa frmRotasDiarias) ---
    gRotasConfirmado = False
    frmRotasDiarias.Caption = "TESTE - Publicar rotas no painel de teste"
    frmRotasDiarias.Show                 ' modal
    Dim confirmado As Boolean: confirmado = gRotasConfirmado
    Unload frmRotasDiarias               ' descarrega p/ a proxima abertura vir limpa
    If Not confirmado Then Exit Sub      ' usuario cancelou

    Dim selDict As Object: Set selDict = SelecionadosDict()
    If selDict.count = 0 Then Exit Sub

    Dim abaAtual As Object: Set abaAtual = ActiveSheet
    Application.ScreenUpdating = False
    On Error GoTo Falha

    ' --- 2) Rotas (mescla por dia) ---
    nRotas = ExecRotas(selDict)

    ' --- 3) Equip det: segue as rotas (so pedidos presentes no TST_ROTAS) ---
    Dim pedDict As Object: Set pedDict = PedidosPublicados()
    nEquip = ExecEquipDet(pedDict)

    ' --- 4) Controle (disponibilidade): sempre os 7 dias ---
    nCtrl = ExecControle()

    abaAtual.Activate
    OcultarAbasTeste
    Application.ScreenUpdating = True

    ' --- 5) Envia as 3 abas para o Google de teste ---
    Dim resp As String
    resp = EnviarParaGoogle(ContatosJson(pedDict))
    If InStr(resp, """ok"":true") > 0 Then
        MsgBox "Rotas publicadas no painel de TESTE." & vbCrLf & vbCrLf & _
               "Dias atualizados: " & DiasTexto(selDict) & vbCrLf & _
               "Paradas: " & nRotas & vbCrLf & _
               "Equipamentos: " & nEquip & vbCrLf & vbCrLf & _
               "O painel em uso nao foi alterado.", vbInformation, "TESTE - Publicar Painel"
    Else
        MsgBox "O envio ao painel de TESTE falhou. Resposta do Google:" & vbCrLf & _
               Left$(resp, 300), vbExclamation, "TESTE - Publicar Painel"
    End If
    Exit Sub

Falha:
    Application.ScreenUpdating = True
    MsgBox "Erro ao publicar: " & Err.Description, vbExclamation, "TESTE - Publicar Painel"
End Sub

'==============================================================================
' SELECAO  ->  converte gRotasSelecionadas (chaves de dia) em siglas SEG..DOM
'==============================================================================
Private Function SelecionadosDict() As Object
    Dim d As Object: Set d = CreateObject("Scripting.Dictionary")
    Dim i As Long, chave As String, sig As String
    On Error Resume Next   ' caso o array nao tenha sido inicializado
    For i = LBound(gRotasSelecionadas) To UBound(gRotasSelecionadas)
        chave = LCase$(Trim$(CStr(gRotasSelecionadas(i))))
        sig = SiglaPorChave(chave)
        If sig <> "" Then
            If Not d.Exists(sig) Then d.Add sig, True
        End If
    Next i
    On Error GoTo 0
    Set SelecionadosDict = d
End Function

' Aceita a chave com acento ("s"&Chr(225)&"b") e tambem "sab" sem acento.
Private Function SiglaPorChave(ByVal k As String) As String
    Dim sab As String: sab = "s" & Chr(225) & "b"
    Select Case k
        Case "seg": SiglaPorChave = "SEG"
        Case "ter": SiglaPorChave = "TER"
        Case "qua": SiglaPorChave = "QUA"
        Case "qui": SiglaPorChave = "QUI"
        Case "sex": SiglaPorChave = "SEX"
        Case sab, "sab": SiglaPorChave = "SAB"
        Case "dom": SiglaPorChave = "DOM"
        Case Else: SiglaPorChave = ""
    End Select
End Function

Private Function DiasTexto(selDict As Object) As String
    Dim ordem As Variant: ordem = Array("SEG", "TER", "QUA", "QUI", "SEX", "SAB", "DOM")
    Dim s As String, i As Long
    For i = 0 To UBound(ordem)
        If selDict.Exists(CStr(ordem(i))) Then
            If s <> "" Then s = s & ", "
            s = s & CStr(ordem(i))
        End If
    Next i
    DiasTexto = s
End Function

' Conjunto de pedidos reais presentes no TST_ROTAS final (col F = 6).
Private Function PedidosPublicados() As Object
    Dim d As Object: Set d = CreateObject("Scripting.Dictionary")
    If Not abaExiste("TST_ROTAS") Then Set PedidosPublicados = d: Exit Function
    Dim pub As Worksheet: Set pub = ThisWorkbook.Sheets("TST_ROTAS")
    Dim lastR As Long: lastR = pub.Cells(pub.Rows.count, 6).End(xlUp).Row
    Dim r As Long, ped As String
    For r = 2 To lastR
        ped = Txt(pub.Cells(r, 6).Value)
        If ped <> "" And ped <> "0" And ped <> "#N/A" Then
            If Not d.Exists(ped) Then d.Add ped, True
        End If
    Next r
    Set PedidosPublicados = d
End Function

'==============================================================================
' ENVIO AO GOOGLE (Web App)
'==============================================================================
Private Function EnviarParaGoogle(ByVal contatos As String) As String
    On Error GoTo eh
    Dim json As String
    json = "{""ROTAS"":" & AbaParaJson("TST_ROTAS") & _
           ",""EQUIP_DET"":" & AbaParaJson("TST_EQUIP_DET") & _
           ",""EQUIP"":" & AbaParaJson("TST_EQUIP") & _
           ",""CONTATOS"":" & contatos & "}"

    Dim http As Object
    Set http = CreateObject("WinHttp.WinHttpRequest.5.1")
    http.SetTimeouts 60000, 60000, 60000, 120000
    http.Open "POST", URL_WEBAPP, False
    http.SetRequestHeader "Content-Type", "application/json; charset=utf-8"
    http.Send Utf8Bytes(json)
    EnviarParaGoogle = http.responseText
    Exit Function
eh:
    EnviarParaGoogle = "FALHOU (" & Err.Description & ")"
End Function

' Telefone e observacao de cada pedido publicado, lidos das abas Pedidos Farra e
' Pedidos BF (so leitura). Nao passa pela roteirizacao nem grava na planilha.
Private Function ContatosJson(pedDict As Object) As String
    Dim sb As String, nomes As Variant, i As Long, ws As Worksheet, r As Long, ult As Long
    Dim cPed As Long, cFone As Long, cObs As Long, ped As String, vistos As Object
    Set vistos = CreateObject("Scripting.Dictionary")
    sb = "[[""Pedido"",""Telefone"",""Obs""]"
    nomes = Array("Pedidos Farra", "Pedidos BF")
    For i = 0 To UBound(nomes)
        If abaExiste(CStr(nomes(i))) Then
            Set ws = ThisWorkbook.Sheets(CStr(nomes(i)))
            cPed = ColunaCab(ws, "N? Pedido")
            cFone = ColunaCab(ws, "Fone")
            cObs = ColunaCab(ws, "Observa??o")
            If cPed > 0 And cFone > 0 And cObs > 0 Then
                ult = ws.Cells(ws.Rows.count, cPed).End(xlUp).Row
                For r = 5 To ult
                    ped = Txt(ws.Cells(r, cPed).Value)
                    If ped <> "" Then
                        If pedDict.Exists(ped) And Not vistos.Exists(ped) Then
                            vistos.Add ped, True
                            sb = sb & ",[""" & JsonEscape(ped) & """,""" & _
                                 JsonEscape(Trim$(CStr2(ws.Cells(r, cFone).Value))) & """,""" & _
                                 JsonEscape(Trim$(CStr2(ws.Cells(r, cObs).Value))) & """]"
                        End If
                    End If
                Next r
            End If
        End If
    Next i
    ContatosJson = sb & "]"
End Function

' Coluna do cabecalho (linha 4) que casa com o modelo. 0 = nao achou.
Private Function ColunaCab(ws As Worksheet, ByVal modelo As String) As Long
    Dim c As Long
    For c = 1 To 60
        If Trim$(CStr2(ws.Cells(4, c).Value)) Like modelo Then
            ColunaCab = c
            Exit Function
        End If
    Next c
End Function

' Le uma aba PUB_ e devolve um array JSON [[..],[..]] (tudo como texto).
Private Function AbaParaJson(nome As String) As String
    If Not abaExiste(nome) Then AbaParaJson = "[]": Exit Function
    Dim ws As Worksheet: Set ws = ThisWorkbook.Sheets(nome)
    Dim dados As Variant: dados = ws.UsedRange.Value
    If Not IsArray(dados) Then AbaParaJson = "[]": Exit Function

    Dim nR As Long, nC As Long, r As Long, c As Long
    nR = UBound(dados, 1): nC = UBound(dados, 2)

    Dim sb As String: sb = "["
    For r = 1 To nR
        If r > 1 Then sb = sb & ","
        sb = sb & "["
        For c = 1 To nC
            If c > 1 Then sb = sb & ","
            sb = sb & """" & JsonEscape(CStr2(dados(r, c))) & """"
        Next c
        sb = sb & "]"
    Next r
    sb = sb & "]"
    AbaParaJson = sb
End Function

Private Function JsonEscape(s As String) As String
    Dim t As String: t = s
    t = Replace(t, "\", "\\")
    t = Replace(t, """", "\""")
    t = Replace(t, vbCrLf, "\n")
    t = Replace(t, vbCr, "\n")
    t = Replace(t, vbLf, "\n")
    t = Replace(t, vbTab, "\t")
    JsonEscape = t
End Function

Private Function CStr2(v As Variant) As String
    If IsError(v) Then CStr2 = "": Exit Function
    If IsNull(v) Then CStr2 = "": Exit Function
    If IsEmpty(v) Then CStr2 = "": Exit Function
    CStr2 = CStr(v)
End Function

' Para descricoes que sao numero (litros do cilindro): arredonda e tira ruido.
Private Function DescTxt(v As Variant) As String
    If IsError(v) Then DescTxt = "": Exit Function
    If IsNull(v) Then DescTxt = "": Exit Function
    If IsEmpty(v) Then DescTxt = "": Exit Function
    If IsNumeric(v) Then
        DescTxt = CStr(CLng(Round(CDbl(v), 0)))
    Else
        DescTxt = Trim$(CStr(v))
    End If
End Function

' Converte string para bytes UTF-8 (para os acentos chegarem certos no Google).
Private Function Utf8Bytes(s As String) As Byte()
    Dim st As Object: Set st = CreateObject("ADODB.Stream")
    st.Type = 2: st.Charset = "utf-8": st.Open
    st.WriteText s
    st.Position = 0
    st.Type = 1            ' binario
    st.Position = 3        ' pula o BOM do utf-8 (3 bytes)
    Utf8Bytes = st.Read
    st.Close
End Function

'==============================================================================
' 1) ROTAS  ->  TST_ROTAS   (MESCLA: preserva dias nao selecionados)
'==============================================================================
Private Function ExecRotas(selDict As Object) As Long
    Dim dias As Variant, siglas As Variant
    dias = Array("ROTA_SEG", "ROTA_TER", "ROTA_QUA", "ROTA_QUI", "ROTA_SEX", "ROTA_SAB", "ROTA_DOM")
    siglas = Array("SEG", "TER", "QUA", "QUI", "SEX", "SAB", "DOM")

    Dim cab As Variant
    cab = Array("Dia", "RotaNum", "Motorista", "Ajudante", "LinkMaps", _
        "Pedido", "Vendedor", "Operacao", "Empresa", "Local", "Regiao", "Cliente", _
        "HrPrevio", "APartirDe", "Evento", "Endereco", "B10", "B20", "B30", "B50", "PublicadoEm")

    Dim pub As Worksheet: Set pub = ObterAbaCriar("TST_ROTAS")

    ' --- Captura as linhas dos dias NAO selecionados (a preservar) ---
    Dim preserved As Collection: Set preserved = New Collection
    Dim temHeader As Boolean: temHeader = (Txt(pub.Cells(1, 1).Value) = "Dia")
    If temHeader Then
        Dim lastR As Long: lastR = pub.Cells(pub.Rows.count, 1).End(xlUp).Row
        Dim rr As Long, diaR As String, cc As Long
        For rr = 2 To lastR
            diaR = Txt(pub.Cells(rr, 1).Value)
            If diaR <> "" And Not selDict.Exists(diaR) Then
                Dim rowArr() As String
                ReDim rowArr(1 To 21)
                For cc = 1 To 21
                    rowArr(cc) = Txt(pub.Cells(rr, cc).Value)
                Next cc
                preserved.Add rowArr
            End If
        Next rr
    End If

    ' --- Reescreve a aba: cabecalho + preservados ---
    pub.Cells.Clear
    pub.Cells.NumberFormat = "@"   ' tudo texto: evita "09:00" virar numero de hora
    pub.Range("A1:U1").Value = cab
    pub.Rows(1).Font.Bold = True

    Dim outRow As Long: outRow = 2
    Dim it As Variant, k As Long
    For Each it In preserved
        For k = 1 To 21
            pub.Cells(outRow, k).Value = it(k)
        Next k
        outRow = outRow + 1
    Next it

    ' --- Acrescenta os dias selecionados (frescos das abas ROTA_) ---
    Dim s As Long
    For s = 0 To UBound(dias)
        If selDict.Exists(CStr(siglas(s))) Then
            If abaExiste(CStr(dias(s))) Then
                outRow = ProcessarAbaRota(ThisWorkbook.Sheets(CStr(dias(s))), CStr(siglas(s)), pub, outRow)
            End If
        End If
    Next s

    ' Carimbo: TODAS as linhas com a hora atual -> cabecalho do painel = ultima publicacao
    Dim ts As String: ts = Format$(Now, "dd/mm/yyyy HH:nn")
    If outRow > 2 Then pub.Range(pub.Cells(2, 21), pub.Cells(outRow - 1, 21)).Value = ts

    pub.Columns.AutoFit
    pub.Columns(5).ColumnWidth = 12   ' LinkMaps
    ExecRotas = outRow - 2
End Function

Private Function ProcessarAbaRota(ws As Worksheet, dia As String, pub As Worksheet, ByVal outRow As Long) As Long
    Dim lastRow As Long
    lastRow = ws.Cells(ws.Rows.count, COL_PEDIDO).End(xlUp).Row

    Dim r As Long, bs As String
    Dim rotaNum As String, motorista As String, ajudante As String
    Dim emBloco As Boolean: emBloco = False
    Dim blocoLinhas() As Long, nBloco As Long
    ReDim blocoLinhas(1 To 200): nBloco = 0

    For r = 1 To lastRow
        bs = Txt(ws.Cells(r, COL_PEDIDO).Value)
        If TituloRota(bs) Then
            rotaNum = NumeroRota(bs)
            ParseEquipe bs, motorista, ajudante
        ElseIf bs = "PEDIDO" Then
            emBloco = True: nBloco = 0
        ElseIf bs = "FINAL" Then
            Dim link As String: link = ProcurarLink(ws, r, lastRow)
            Dim i As Long
            For i = 1 To nBloco
                GravarParada pub, outRow, dia, rotaNum, motorista, ajudante, link, ws, blocoLinhas(i)
                outRow = outRow + 1
            Next i
            emBloco = False: nBloco = 0
        ElseIf emBloco Then
            If ParadaValida(ws, r) Then
                nBloco = nBloco + 1
                If nBloco > UBound(blocoLinhas) Then ReDim Preserve blocoLinhas(1 To nBloco + 50)
                blocoLinhas(nBloco) = r
            End If
        End If
    Next r
    ProcessarAbaRota = outRow
End Function

Private Sub GravarParada(pub As Worksheet, outRow As Long, dia As String, rotaNum As String, _
                         motorista As String, ajudante As String, link As String, _
                         ws As Worksheet, r As Long)
    pub.Cells(outRow, 1).Value = dia
    pub.Cells(outRow, 2).Value = rotaNum
    pub.Cells(outRow, 3).Value = motorista
    pub.Cells(outRow, 4).Value = ajudante
    pub.Cells(outRow, 5).Value = link
    pub.Cells(outRow, 6).Value = Txt(ws.Cells(r, COL_PEDIDO).Value)
    pub.Cells(outRow, 7).Value = Txt(ws.Cells(r, COL_VENDEDOR).Value)
    pub.Cells(outRow, 8).Value = UCase$(Txt(ws.Cells(r, COL_OPERACAO).Value))
    pub.Cells(outRow, 9).Value = Txt(ws.Cells(r, COL_EMPRESA).Value)
    pub.Cells(outRow, 10).Value = Txt(ws.Cells(r, COL_LOCAL).Value)
    pub.Cells(outRow, 11).Value = Txt(ws.Cells(r, COL_REGIAO).Value)
    pub.Cells(outRow, 12).Value = Txt(ws.Cells(r, COL_CLIENTE).Value)
    pub.Cells(outRow, 13).Value = FormatarHora(ws.Cells(r, COL_HRPREVIO).Value)
    pub.Cells(outRow, 14).Value = HoraEventoOK(Txt(ws.Cells(r, COL_APARTIR).Value))
    pub.Cells(outRow, 15).Value = HoraEventoOK(Txt(ws.Cells(r, COL_EVENTO).Value))
    pub.Cells(outRow, 16).Value = Txt(ws.Cells(r, COL_ENDERECO).Value)
    pub.Cells(outRow, 17).Value = Num(ws.Cells(r, COL_B10).Value)
    pub.Cells(outRow, 18).Value = Num(ws.Cells(r, COL_B20).Value)
    pub.Cells(outRow, 19).Value = Num(ws.Cells(r, COL_B30).Value)
    pub.Cells(outRow, 20).Value = Num(ws.Cells(r, COL_B50).Value)
End Sub

'==============================================================================
' 2) EQUIP DET  ->  TST_EQUIP_DET  (Status = ALOCADO E pedido presente nas rotas)
'==============================================================================
Private Function ExecEquipDet(pedDict As Object) As Long
    Dim pub As Worksheet: Set pub = ObterAbaLimpa("TST_EQUIP_DET")
    pub.Cells.NumberFormat = "@"
    pub.Range("A1:D1").Value = Array("Pedido", "Categoria", "Numero", "Descricao")
    pub.Rows(1).Font.Bold = True

    Dim outRow As Long: outRow = 2
    '                aba          1aLin categoria    colPed colNum colDesc colStatus  pedDict
    outRow = LerEquip(pub, outRow, "Chopeiras", 2, "CHOPEIRA", 7, 1, 3, 4, pedDict)
    outRow = LerEquip(pub, outRow, "Extratoras", 2, "EXTRATORA", 6, 1, 0, 3, pedDict)
    outRow = LerEquip(pub, outRow, "Cilindros", 3, "CILINDRO", 4, 6, 12, 1, pedDict)

    pub.Columns.AutoFit
    ExecEquipDet = outRow - 2
End Function

' Equipamento reaproveitado: Chopeiras, Extratoras e Cilindros guardam so o pedido
' atual, e o pedido anterior some de la. Aqui o que falta e completado pela aba
' Equipamentos (R:X chopeiras, Y extratoras, Z cilindros). O cadastro tem prioridade:
' se houve troca manual do numero, vale o que esta nele.
Private Function FaltantesEquip(ByVal ws As Worksheet, ByVal primeira As Long, ByVal categoria As String, _
                                ByVal cPed As Long, ByVal cNum As Long, ByVal cDesc As Long, _
                                ByVal cSta As Long, ByVal peds As Object) As Collection
    Dim res As New Collection, we As Worksheet, wx As Worksheet
    Dim tem As Object, qtd As Object, emUso As Object, descr As Object
    Dim r As Long, c As Long, c1 As Long, c2 As Long, i As Long, passo As Long, falta As Long
    Dim ped As String, num As String, nums As String, partes As Variant, d As String
    Set FaltantesEquip = res
    For Each wx In ThisWorkbook.Worksheets
        If wx.Name = "Equipamentos" Then Set we = wx
    Next wx
    If we Is Nothing Then Exit Function

    Set tem = CreateObject("Scripting.Dictionary")
    Set qtd = CreateObject("Scripting.Dictionary")
    Set emUso = CreateObject("Scripting.Dictionary")
    Set descr = CreateObject("Scripting.Dictionary")
    For r = primeira To ws.Cells(ws.Rows.Count, cNum).End(xlUp).Row
        num = UCase$(Txt(ws.Cells(r, cNum).Value))
        ped = Txt(ws.Cells(r, cPed).Value)
        If num <> "" And num <> "0" Then
            If cDesc > 0 Then descr(num) = DescTxt(ws.Cells(r, cDesc).Value)
            If ped <> "" And ped <> "0" And UCase$(Txt(ws.Cells(r, cSta).Value)) = "ALOCADO" Then
                emUso(num) = True
                If Not tem.Exists(ped & "|" & num) Then
                    tem(ped & "|" & num) = True
                    qtd(ped) = qtd(ped) + 1
                End If
            End If
        End If
    Next r

    Select Case categoria
        Case "CHOPEIRA": c1 = 18: c2 = 24
        Case "EXTRATORA": c1 = 25: c2 = 25
        Case Else: c1 = 26: c2 = 26
    End Select
    For r = 9 To we.Cells(we.Rows.Count, 1).End(xlUp).Row
        ped = Txt(we.Cells(r, 1).Value)
        If ped <> "" Then
            If peds.Exists(ped) Then
                nums = ""
                For c = c1 To c2
                    d = Txt(we.Cells(r, c).Value)
                    If d <> "" And d <> "0" Then nums = nums & " / " & d
                Next c
                partes = Split(Mid$(nums, 4), " / ")
                falta = 0
                For i = LBound(partes) To UBound(partes)
                    If Trim$(partes(i)) <> "" Then falta = falta + 1
                Next i
                If qtd.Exists(ped) Then falta = falta - qtd(ped)
                ' 1a volta: numeros que hoje estao em outro pedido; 2a volta: os demais
                For passo = 1 To 2
                    For i = LBound(partes) To UBound(partes)
                        num = UCase$(Trim$(partes(i)))
                        If falta > 0 And num <> "" Then
                            If Not tem.Exists(ped & "|" & num) And (passo = 2 Or emUso.Exists(num)) Then
                                d = ""
                                If descr.Exists(num) Then d = descr(num)
                                res.Add Array(ped, num, d)
                                tem(ped & "|" & num) = True
                                falta = falta - 1
                            End If
                        End If
                    Next i
                Next passo
            End If
        End If
    Next r
End Function

Private Function LerEquip(pub As Worksheet, ByVal outRow As Long, abaNome As String, _
                          primeiraLinha As Long, categoria As String, _
                          colPedido As Long, colNumero As Long, colDesc As Long, _
                          colStatus As Long, pedDict As Object) As Long
    If Not abaExiste(abaNome) Then LerEquip = outRow: Exit Function
    Dim ws As Worksheet: Set ws = ThisWorkbook.Sheets(abaNome)
    Dim lastRow As Long: lastRow = ws.Cells(ws.Rows.count, colPedido).End(xlUp).Row

    Dim r As Long, ped As String, st As String
    For r = primeiraLinha To lastRow
        ped = Txt(ws.Cells(r, colPedido).Value)
        st = UCase$(Txt(ws.Cells(r, colStatus).Value))
        ' So entra se ALOCADO e se o pedido estiver presente nas rotas publicadas
        If ped <> "" And ped <> "#N/A" And ped <> "0" And st = "ALOCADO" Then
            If pedDict.Exists(ped) Then
                pub.Cells(outRow, 1).Value = ped
                pub.Cells(outRow, 2).Value = categoria
                pub.Cells(outRow, 3).Value = Txt(ws.Cells(r, colNumero).Value)
                If colDesc > 0 Then pub.Cells(outRow, 4).Value = DescTxt(ws.Cells(r, colDesc).Value)
                outRow = outRow + 1
            End If
        End If
    Next r

    ' Equipamentos que ja passaram para outro pedido
    Dim x As Variant
    For Each x In FaltantesEquip(ws, primeiraLinha, categoria, colPedido, colNumero, colDesc, colStatus, pedDict)
        pub.Cells(outRow, 1).Value = x(0)
        pub.Cells(outRow, 2).Value = categoria
        pub.Cells(outRow, 3).Value = x(1)
        If x(2) <> "" Then pub.Cells(outRow, 4).Value = x(2)
        outRow = outRow + 1
    Next x
    LerEquip = outRow
End Function

'==============================================================================
' 3) CONTROLE  ->  TST_EQUIP  (SEDE e D+1 por dia)  [sempre 7 dias - inalterado]
'==============================================================================
Private Function ExecControle() As Long
    If Not abaExiste("Controle_Equip") Then ExecControle = 0: Exit Function
    Dim ws As Worksheet: Set ws = ThisWorkbook.Sheets("Controle_Equip")

    Dim pub As Worksheet: Set pub = ObterAbaLimpa("TST_EQUIP")
    pub.Cells.NumberFormat = "@"
    pub.Range("A1:G1").Value = Array("Dia", "Data", "Equipamento", "SEDE", "D1", "REAP", "RET")
    pub.Rows(1).Font.Bold = True

    Dim blocos As Variant: blocos = Array(7, 12, 17, 22, 27, 32, 37)
    Dim lastA As Long: lastA = ws.Cells(ws.Rows.count, 1).End(xlUp).Row

    Dim outRow As Long: outRow = 2
    Dim bi As Long, c As Long, r As Long
    For bi = 0 To UBound(blocos)
        c = blocos(bi)
        Dim dv As Variant: dv = ws.Cells(LINHA_DATAS, c).Value
        If IsDate(dv) Then
            Dim dia As String: dia = SiglaDia(CDate(dv))
            Dim dataTxt As String: dataTxt = Format$(CDate(dv), "dd/mm/yyyy")
            For r = PRIMEIRA_LINHA_EQUIP To lastA
                Dim nome As String: nome = Txt(ws.Cells(r, 1).Value)
                If nome <> "" And UCase$(nome) <> "TOTAL" Then
                    pub.Cells(outRow, 1).Value = dia
                    pub.Cells(outRow, 2).Value = dataTxt
                    pub.Cells(outRow, 3).Value = nome
                    pub.Cells(outRow, 4).Value = Num(ws.Cells(r, c + 2).Value)  ' SEDE
                    pub.Cells(outRow, 5).Value = Num(ws.Cells(r, c + 4).Value)  ' D+1
                    pub.Cells(outRow, 6).Value = Num(ws.Cells(r, c + 1).Value)  ' REAP
                    pub.Cells(outRow, 7).Value = Num(ws.Cells(r, c + 3).Value)  ' RET
                    outRow = outRow + 1
                End If
            Next r
        End If
    Next bi

    pub.Columns.AutoFit
    ExecControle = outRow - 2
End Function

'==============================================================================
' AUXILIARES (compartilhados)
'==============================================================================
Private Function TituloRota(bs As String) As Boolean
    TituloRota = (Left$(bs, 5) = "ROTA " And InStr(bs, "(") > 0)
End Function

Private Function NumeroRota(bs As String) As String
    Dim p As Long, q As Long
    p = 6
    q = InStr(p, bs, " ")
    If q = 0 Then q = InStr(p, bs, "(")
    If q > p Then NumeroRota = Trim$(Mid$(bs, p, q - p)) Else NumeroRota = ""
End Function

Private Sub ParseEquipe(bs As String, ByRef motorista As String, ByRef ajudante As String)
    motorista = "": ajudante = ""
    Dim pos As Long: pos = InStr(bs, " - ")
    If pos = 0 Then Exit Sub
    Dim resto As String, barra As Long
    resto = Trim$(Mid$(bs, pos + 3))
    barra = InStr(resto, "/")
    If barra > 0 Then
        motorista = Trim$(Left$(resto, barra - 1))
        ajudante = Trim$(Mid$(resto, barra + 1))
    Else
        motorista = Trim$(resto)
    End If
End Sub

Private Function ProcurarLink(ws As Worksheet, finalRow As Long, lastRow As Long) As String
    Dim r As Long, lim As Long
    lim = finalRow + 6
    If lim > lastRow Then lim = lastRow
    For r = finalRow + 1 To lim
        If Txt(ws.Cells(r, COL_PEDIDO).Value) Like "LINK MAPA*" Then
            ProcurarLink = ExtrairLink(ws.Cells(r, 3))
            Exit Function
        End If
    Next r
    ProcurarLink = ""
End Function

Private Function ExtrairLink(cel As Range) As String
    If cel.Hyperlinks.count > 0 Then
        ExtrairLink = cel.Hyperlinks(1).Address
        Exit Function
    End If
    Dim f As String: f = cel.Formula
    If InStr(1, f, "HYPERLINK(", vbTextCompare) > 0 Then
        Dim a As Long, b As Long
        a = InStr(f, """")
        If a > 0 Then
            b = InStr(a + 1, f, """")
            If b > a Then ExtrairLink = Mid$(f, a + 1, b - a - 1): Exit Function
        End If
    End If
    ExtrairLink = Txt(cel.Value)
End Function

Private Function ParadaValida(ws As Worksheet, r As Long) As Boolean
    Dim ped As Variant, op As String, temPedido As Boolean
    ped = ws.Cells(r, COL_PEDIDO).Value
    op = UCase$(Txt(ws.Cells(r, COL_OPERACAO).Value))
    temPedido = False
    If Not IsError(ped) Then
        If IsNumeric(ped) Then
            If CDbl(ped) > 0 Then temPedido = True   ' pedido 0 nao conta como parada
        End If
    End If
    ' Linha com endereco real e parada legitima mesmo sem pedido (ex.: ALLIANCE GASES).
    Dim temEndereco As Boolean
    temEndereco = (Txt(ws.Cells(r, COL_ENDERECO).Value) <> "")
    ' Recarga na base pode existir sem pedido:
    Dim opOK As Boolean
    opOK = (op = "RECARREGAR" Or op = "CARREGAR")
    ParadaValida = (temPedido Or temEndereco Or opOK)
End Function

Private Function FormatarHora(v As Variant) As String
    If IsError(v) Then FormatarHora = "": Exit Function
    If IsNumeric(v) Then FormatarHora = Format$(CDate(v), "hh:mm") Else FormatarHora = Txt(v)
End Function

Private Function HoraEventoOK(s As String) As String
    Dim t As String: t = UCase$(Replace(Trim$(s), " ", ""))
    If Len(t) >= 2 And Right$(t, 1) = "H" Then
        Dim Num As String: Num = Left$(t, Len(t) - 1)
        If IsNumeric(Num) And Len(Num) <= 2 Then HoraEventoOK = t: Exit Function
    End If
    HoraEventoOK = ""
End Function

Private Function SiglaDia(d As Date) As String
    Select Case Weekday(d, vbMonday)
        Case 1: SiglaDia = "SEG"
        Case 2: SiglaDia = "TER"
        Case 3: SiglaDia = "QUA"
        Case 4: SiglaDia = "QUI"
        Case 5: SiglaDia = "SEX"
        Case 6: SiglaDia = "SAB"
        Case 7: SiglaDia = "DOM"
    End Select
End Function

Private Function Num(v As Variant) As Variant
    If IsError(v) Then Num = "": Exit Function
    If IsNull(v) Then Num = "": Exit Function
    If IsNumeric(v) Then Num = CDbl(v) Else Num = Txt(v)
End Function

Private Function Txt(v As Variant) As String
    If IsError(v) Then Txt = "": Exit Function
    If IsNull(v) Then Txt = "": Exit Function
    If IsNumeric(v) Then
        Dim d As Double: d = CDbl(v)
        If d = Int(d) Then Txt = CStr(CLng(d)) Else Txt = Trim$(CStr(v))
    Else
        Txt = Trim$(CStr(v))
    End If
End Function

Private Function ObterAbaLimpa(nome As String) As Worksheet
    Dim ws As Worksheet
    On Error Resume Next
    Set ws = ThisWorkbook.Sheets(nome)
    On Error GoTo 0
    If ws Is Nothing Then
        Set ws = ThisWorkbook.Sheets.Add(After:=ThisWorkbook.Sheets(ThisWorkbook.Sheets.count))
        ws.Name = nome
    Else
        ws.Cells.Clear
    End If
    Set ObterAbaLimpa = ws
End Function

' Cria a aba se nao existir, mas NAO limpa (usada na mescla do TST_ROTAS).
Private Function ObterAbaCriar(nome As String) As Worksheet
    Dim ws As Worksheet
    On Error Resume Next
    Set ws = ThisWorkbook.Sheets(nome)
    On Error GoTo 0
    If ws Is Nothing Then
        Set ws = ThisWorkbook.Sheets.Add(After:=ThisWorkbook.Sheets(ThisWorkbook.Sheets.count))
        ws.Name = nome
    End If
    Set ObterAbaCriar = ws
End Function

Private Function abaExiste(nome As String) As Boolean
    Dim ws As Worksheet
    On Error Resume Next
    Set ws = ThisWorkbook.Sheets(nome)
    On Error GoTo 0
    abaExiste = Not (ws Is Nothing)
End Function

' As abas de apoio do teste ficam ocultas, como as PUB_.
Private Sub OcultarAbasTeste()
    Dim n As Variant
    On Error Resume Next
    For Each n In Array("TST_ROTAS", "TST_EQUIP_DET", "TST_EQUIP")
        ThisWorkbook.Sheets(CStr(n)).Visible = xlSheetHidden
    Next n
    On Error GoTo 0
End Sub
