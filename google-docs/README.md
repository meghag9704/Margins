# Margins for Google Docs (beta)

A sidebar in Google Docs. It shows exactly what an AI would see from your doc, with your private parts taken out, then copies it and opens Claude, ChatGPT, Gemini or Copilot. You can paste back the part of the answer you want to keep.

## Your own annotation system

Everyone marks private things differently. In the **Rules** tab you choose what counts as private:

- **Marker:** `//` by default. Everything after it on a line stays out. You can change it to anything, like `PRIVATE:` or `[me]`.
- **Highlights:** Margins lists the highlight colors used in your doc. Tick the ones that mean private.
- **Text colors:** the same, for colored text.
- **Strikethrough:** struck-through text can count as private.
- **Kept from AI:** text you kept from earlier answers isn't sent again.

Rules are saved to your Google account and apply in every doc.

## What it can access

Only the doc that's open (the `documents.currentonly` permission). Margins never calls an AI itself, and there's no Margins server. The Sent log is stored in your Google account.

## Install (beta, about 5 minutes per doc)

1. Open a Google Doc. Go to **Extensions › Apps Script**.
2. Rename the project to `Margins`.
3. In `Code.gs`, delete what's there and paste in `Code.gs` from this folder.
4. Click **+ › Script**, name it `Rules`, and paste in `Rules.gs`.
5. Click **+ › HTML**, name it `Sidebar`, and paste in `Sidebar.html`.
6. Go to **Project Settings** (the gear), turn on **Show "appsscript.json" manifest file**, go back to the editor, and paste `appsscript.json` into it.
7. Save (Cmd+S). Reload the doc.
8. Go to **Extensions › Margins › Open Margins**. Google asks for permission the first time. Since this isn't a published add-on yet, Google shows "Google hasn't verified this app": click **Advanced › Go to Margins**.

This beta install works in that one doc. To use it in every doc without pasting, it needs to be published as an unlisted Google Workspace add-on (planned).

## Tests

| # | Do this | Pass if |
| --- | --- | --- |
| 1 | Write a few lines, one with `//` partway through | The Send tab shows the line cut at `//` |
| 2 | Highlight a phrase yellow. In Rules, tick yellow and save. Back in Send, press Refresh | The phrase is gone from the preview |
| 3 | Select one paragraph, choose Selected text | Only that paragraph shows |
| 4 | Ask a question and press Copy and open Claude | Claude opens with the question and the visible text only |
| 5 | Copy part of the answer, paste it in Keep, press Keep at end | A "Kept from AI" section appears at the end with the date, your question and the text |
| 6 | Send again | The Kept from AI section isn't included |
| 7 | Open Sent | Shows what went out, word for word |
