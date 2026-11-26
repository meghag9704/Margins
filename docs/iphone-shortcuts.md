# Margins on iPhone

Two Shortcuts let you use Margins from any app's Share button, with any AI: **Ask (Margins)** sends a note with the `//` parts removed, and **Keep (Margins)** saves part of an answer to your notes.

These take about 10 minutes to build once in the Shortcuts app.

## Before you start

In Apple Notes, make a folder called **Margins** with two empty notes in it: **Margins Log** and **Kept**.

## Ask (Margins)

1. Open Shortcuts, tap **+**, and name the shortcut **Ask (Margins)**.
2. Tap the **ⓘ** button. Turn on **Show in Share Sheet**, and set it to receive **Text**.
3. Add these actions in order:
   1. **Replace Text.** Find: `(?m)(^|[^:])//.*$` Replace with: `$1`. Turn on **Regular Expression**. Set it to act on **Shortcut Input**. This step removes the `//` parts.
   2. **Ask for Input**, with the prompt "What do you want to ask?"
   3. **Text:** *Provided Input*, a blank line, `My notes:`, a new line, then *Updated Text*.
   4. **Append to Note:** add *Text* to **Margins Log**.
   5. **Copy to Clipboard** with *Text*.
   6. **URL Encode** *Text*.
   7. **Open URLs:** `https://claude.ai/new?q=` followed by *URL Encoded Text*. For ChatGPT, use `https://chatgpt.com/?q=` instead.

For a photo of a handwritten page, make a copy of this shortcut that receives **Images**, and add **Extract Text from Image** before the Replace Text step.

## Keep (Margins)

1. A new shortcut called **Keep (Margins)**, with **Show in Share Sheet** on, receiving **Text**.
2. **Text:** `AI · `, then *Current Date*, a new line, then *Shortcut Input*.
3. **Append to Note:** add *Text* to **Kept**.

## Use

- **Ask:** in a note, select text (or not, to send the whole note), then tap **Share › Ask (Margins)**.
- **Keep:** in the AI app, select part of the answer, then tap **Share › Keep (Margins)**.
- **Check what was sent:** open the **Margins Log** note.

## Known limits

- The marker is `//` only. Highlights and colors aren't supported on iPhone.
- The link may open the AI in Safari instead of the app.
- Some AI apps don't show Share when you select text. If that happens, copy the text, open the Shortcuts app and run Keep (Margins) from there.
- Gemini and Copilot don't accept a filled-in message. The message is copied, so paste it.
