Attribute VB_Name = "ModLimparPainelTeste"
'==============================================================================
' LIMPAR PAINEL - VERSAO DE TESTE
'------------------------------------------------------------------------------
' Rode UMA vez no inicio da semana, ANTES da primeira publicacao no teste.
'
'  - Limpa os dados da semana anterior no ambiente de TESTE.
'  - Libera os barris. Mantem o historico, as fotos e as entregas que ainda vao sair.
'  - Nao mexe no painel em uso nem nas abas PUB_.
'
' COMO USAR: Alt+F8 -> LimparPainelTeste (ou associe a um botao).
'==============================================================================
Option Explicit

' Apps Script de TESTE (o mesmo do PublicarPainelTeste).
Private Const URL_WEBAPP As String = "https://script.google.com/macros/s/AKfycbykOwakp2ZMRKsj4q6UzYnLj0wLaZeDZay7y43FqxlxoMW5yiPc47nwun7rfO0tzESE/exec"

Public Sub LimparPainelTeste()
    Dim resp As String, nomes As Variant, i As Long
    If MsgBox("Isto limpa o painel de TESTE: rotas, contatos, pedidos e barris da semana anterior." & vbCrLf & vbCrLf & _
              "Ficam o historico e os pedidos com entrega de hoje em diante." & vbCrLf & _
              "O painel em uso nao muda." & vbCrLf & vbCrLf & "Continuar?", _
              vbQuestion + vbYesNo + vbDefaultButton2, "TESTE - Limpar Painel") <> vbYes Then Exit Sub

    Application.StatusBar = "Limpando o painel de teste..."
    resp = EnviarLimpeza()
    Application.StatusBar = False
    If InStr(resp, """ok"":true") = 0 Then
        MsgBox "A limpeza falhou e nada foi alterado na planilha. Resposta do Google:" & vbCrLf & _
               Left$(resp, 300), vbExclamation, "TESTE - Limpar Painel"
        Exit Sub
    End If

    nomes = Array("TST_ROTAS", "TST_EQUIP_DET", "TST_EQUIP")
    For i = 0 To UBound(nomes)
        LimparAbaTeste CStr(nomes(i))
    Next i
    MsgBox "Painel de TESTE limpo." & vbCrLf & vbCrLf & TextoResposta(resp) & vbCrLf & vbCrLf & _
           "Agora publique as rotas da semana nova.", vbInformation, "TESTE - Limpar Painel"
End Sub

Private Function EnviarLimpeza() As String
    Dim http As Object
    On Error GoTo eh
    Set http = CreateObject("WinHttp.WinHttpRequest.5.1")
    http.SetTimeouts 60000, 60000, 60000, 120000
    http.Open "POST", URL_WEBAPP, False
    http.SetRequestHeader "Content-Type", "application/json; charset=utf-8"
    http.Send "{""acao"":""limpar_semana""}"
    EnviarLimpeza = http.ResponseText
    Exit Function
eh:
    EnviarLimpeza = "FALHOU (" & Err.Description & ")"
End Function

Private Function TextoResposta(ByVal resp As String) As String
    Dim a As Long, b As Long, chave As String
    chave = """mensagem"":"""
    a = InStr(resp, chave)
    If a = 0 Then Exit Function
    a = a + Len(chave)
    b = InStr(a, resp, """")
    If b > a Then TextoResposta = Mid$(resp, a, b - a)
End Function

Private Sub LimparAbaTeste(ByVal nome As String)
    Dim ws As Worksheet
    On Error Resume Next
    Set ws = ThisWorkbook.Worksheets(nome)
    On Error GoTo 0
    If Not ws Is Nothing Then ws.Cells.Clear
End Sub
