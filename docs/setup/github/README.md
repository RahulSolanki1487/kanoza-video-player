# GitHub files to move into `.github/`

These are ready to use but couldn't be written into `.github/` automatically. From the repo root:

```powershell
New-Item -ItemType Directory -Force .github\workflows | Out-Null
Move-Item docs\setup\github\pull_request_template.md .github\
Move-Item docs\setup\github\workflows\ci.yml .github\workflows\
```

Then delete this folder and commit.
