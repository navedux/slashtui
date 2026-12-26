# The example deploy command. It asks what it doesn't know, and once more before production.
Output films/deploy.mp4
Source films/look.tape

Sleep 800ms
Type "deploy"
Sleep 400ms
Enter
Wait+Screen /Environment/
Sleep 1s
Down
Sleep 700ms
Enter
Wait+Screen /Checks/
Sleep 1500ms
Enter
Wait+Screen /Deploy to production\?/
Sleep 1500ms
Left
Sleep 700ms
Enter
Wait+Screen@20s /Took/
Sleep 3s
