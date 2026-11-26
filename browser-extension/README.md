# Margins for Chrome

Works on **claude.ai, chatgpt.com, gemini.google.com and copilot.microsoft.com**, in Chrome, Edge, Brave or Arc.

- **Paste:** when you paste into the chat box, Margins takes out the private parts first. That covers your marker, plus any highlight colors, text colors or strikethrough you've set as private. Formatting comes along when you copy from Google Docs, Word, Notion and most web pages, so a yellow highlight in your Google Doc can mean private here too.
- **Typing:** if you type your marker in the chat box, a bar offers to remove those parts. Pressing Enter stops once and asks first.
- **Keep:** select part of an answer and click **Keep**. Open Margins from the toolbar to see what you've kept, copy it into your notes, or delete it.
- **Sent:** the popup shows what Margins cleaned, word for word.
- **Rules** sync to Chrome on every computer where you're signed in.

## Install (beta)

Until Margins is in the Chrome Web Store:

1. Download this repo (**Code › Download ZIP**) and unzip it.
2. In Chrome, go to `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the `browser-extension` folder.
5. Click the puzzle icon in the toolbar and pin **Margins**.
6. Click Margins, open **Rules**, set your marker and colors, and click **Save rules**.

## One set of rules everywhere

The Rules tab also shows your rules as plain text:

```
marker: [me]
highlight: yellow, #b7e1cd
text color: red
strikethrough: no
```

Paste that into a note called **Margins rules**, in your Apple Notes Margins folder or as `Margins rules.md` in your notes folder. The Mac and Windows connector reads its marker from that note, so changing the note changes it everywhere the note syncs. To bring rules from the note into the extension, paste them in and click **Use these**.

## What it can't do

- It only cleans text when you **paste** it, or when you click **Remove** for typed text. Text that gets into the chat another way, such as an uploaded file or a connector, isn't checked.
- Keeping saves to the extension. Copy kept items into your notes from the popup.
- Sites change their pages. If something stops working on one site, report it.

## Privacy

The extension has no server and sends nothing anywhere. It only runs on the four chat sites. Rules are stored in Chrome sync. Kept items and the Sent log stay in this browser.
