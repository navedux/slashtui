# The example agent. It asks before it changes a file, and gets a no for the command that can't be taken back.
Output films/agent.mp4
Set Columns 84
Set Rows 33
Source films/look.tape

Sleep 300ms
Type "agent"
Sleep 200ms
Enter
Wait+Screen /payment test fails/
Sleep 1500ms
Enter
Wait+Screen@20s /Approve/
Sleep 4500ms
Enter
Wait+Screen@20s /Allow once/
Sleep 3s
Enter
Wait+Screen /do instead/
Sleep 1500ms
Enter
Wait+Screen@20s /only on this computer/
Sleep 3s
