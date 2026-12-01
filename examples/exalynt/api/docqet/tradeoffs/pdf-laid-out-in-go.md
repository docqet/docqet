---
docqet: tradeoff
id: pdf-laid-out-in-go
name: PDFs drawn in Go without Unicode fonts
kind: technical
on: [component:agreements]
description: >-
  The PDF is laid out in Go with fpdf's Helvetica, not a browser or a Unicode
  font, so there's no headless browser to run or font to ship.
drawback: >-
  A character outside Windows-1252 is "?" for good once accepted, so a name
  with characters outside Western European alphabets keeps them as "?" in its
  PDF.
---
