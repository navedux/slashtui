# How every film looks, and what its commands start: the programs in this folder.
# VHS reads settings only at the very top, so a film says where it goes and how big its window is, and then takes this file.
Set FontSize 22
Set LetterSpacing 0
Set Padding 24
Set Margin 24
Set MarginFill "#100F0E"
Set BorderRadius 12
Set TypingSpeed 60ms
Set CursorBlink false
Set Theme { "name": "slashtui", "background": "#181716", "foreground": "#E9E7E6", "cursor": "#E9E7E6", "selection": "#3A3938", "black": "#000000", "red": "#CD3131", "green": "#0DBC79", "yellow": "#E5E510", "blue": "#2472C8", "magenta": "#BC3FBC", "cyan": "#11A8CD", "white": "#E5E5E5", "brightBlack": "#666666", "brightRed": "#F14C4C", "brightGreen": "#23D18B", "brightYellow": "#F5F543", "brightBlue": "#3B8EEA", "brightMagenta": "#D670D6", "brightCyan": "#29B8DB", "brightWhite": "#E5E5E5" }
Hide
Env COLORTERM "truecolor"
Env SLASHTUI_THEME "dark"
Type@1ms `PS1='$ '; npx() { node packages/demo/dist/packages/demo/src/main.js; }; agent() { node examples/dist/agent/main.js; }; deploy() { node examples/dist/deploy/main.js; }; clear`
Enter
Sleep 500ms
Show
