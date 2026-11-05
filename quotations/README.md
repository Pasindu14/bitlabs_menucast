# Quotations

One folder per quotation (`<number>-<client>/`) with the editable `quotation.html` and the sent PDF.
Shared logo: `bitlabs-logo.png`.

Re-render a PDF after editing the HTML (Git Bash, from the repo root):

```sh
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --no-pdf-header-footer --virtual-time-budget=8000 --print-to-pdf="$(pwd -W)/quotations/26-benildus/Bitlabs-MenuCast-Quotation-26.pdf" "file:///$(pwd -W)/quotations/26-benildus/quotation.html"
```
