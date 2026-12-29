---
docqet: tradeoff
id: sqlite
name: One SQLite file
kind: technical
on: [component:server]
description: >-
  By default, the server keeps everything but uploaded files in one SQLite
  file, through a pure-Go driver, rather than in a database server.
benefit: >-
  One binary and one file to run for each client, and an image with no C
  libraries.
drawback: >-
  One server process per database, so running several replicas takes setting up
  Postgres instead, and a bucket for any uploaded files.
---
