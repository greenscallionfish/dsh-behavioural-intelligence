@echo off
setlocal
set "DSH_HOME=D:\dsh-test-home"
rem Clear inherited desktop-session environment that may leak into the child boot.
set "DSH_PROFILE="
set "DSH_PROFILE_DIR="
set "DSH_SHELL="
set "DSH_WEB_URL="
set "DSH_SESSION_ID="
set "DSH_INSTALL_DIR="
set "DSH_NODE_EXECUTABLE=D:\Users\44762\AppData\Local\Programs\DeepSeek Harness\DeepSeek Harness.exe"
cd /d "D:\dsh-test-home"
"D:\Users\44762\AppData\Local\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" --profile cf-headless --permission-mode danger-full-access --approval-policy never "仅回复两个字：OK"
