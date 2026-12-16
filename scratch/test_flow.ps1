$quote = Invoke-RestMethod -Method Post -Uri 'http://localhost:4000/api/v1/transfers/quote' -ContentType 'application/json' -Body '{"items":[{"name":"test.txt","size":11,"path":"test.txt","type":"text/plain"}],"hasFolder":false}'
Write-Host ("Quote allowed: " + $quote.allowed)

$create = Invoke-RestMethod -Method Post -Uri 'http://localhost:4000/api/v1/transfers' -ContentType 'application/json' -Body '{"items":[{"name":"test.txt","size":11,"path":"test.txt","type":"text/plain"}],"hasFolder":false,"senderName":"TestSender"}'
$transferId = $create.transferId
$itemId = $create.items[0].itemId
Write-Host ("Transfer ID: " + $transferId + " | Item ID: " + $itemId)

$uploadRes = Invoke-RestMethod -Method Put -Uri ("http://localhost:4000/api/v1/transfers/" + $transferId + "/items/" + $itemId) -ContentType 'application/octet-stream' -Body 'Hello World'
Write-Host ("Upload OK: " + $uploadRes.ok)

$complete = Invoke-RestMethod -Method Post -Uri ("http://localhost:4000/api/v1/transfers/" + $transferId + "/complete")
$code = $complete.code
Write-Host ("Generated Share Code: " + $code + " | State: " + $complete.state)

$verify = Invoke-RestMethod -Method Post -Uri 'http://localhost:4000/api/v1/receive/verify' -ContentType 'application/json' -Body ('{"code":"' + $code + '"}')
Write-Host ("Verified Transfer: " + $verify.transferId + " | Download Token: " + $verify.downloadToken.Substring(0, 10) + "...")

$downloaded = Invoke-RestMethod -Method Get -Uri ("http://localhost:4000/api/v1/receive/" + $transferId + "/items/" + $itemId + "?t=" + $verify.downloadToken)
Write-Host ("Downloaded Content: " + $downloaded)
