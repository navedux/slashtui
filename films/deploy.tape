# The example deploy command. It asks what it doesn't know, and once more before production.
Output films/deploy.mp4
Set Columns 64
Set Rows 16
Source films/look.tape

Sleep 300ms
Type "deploy"
Sleep 200ms
Enter
Wait+Screen /Environment/
Sleep 1s
Down
Sleep 700ms
Enter
Wait+Screen /Checks/
Sleep 2200ms
Enter
Wait+Screen /Deploy to production\?/
Sleep 1500ms
Left
Sleep 700ms
Enter
Wait+Screen@20s /Took/
Sleep 3s
