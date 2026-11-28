# Copyfish — Chrome + LM Studio OCR

This fork keeps the existing Copyfish capture and result UI, but supports only:

- Google Chrome (Manifest V3)
- LM Studio vision models through the OpenAI-compatible local API
- English (`eng`) and Simplified Chinese (`chs`), plus Auto-Detect between them
- Desktop screenshots through the existing XModule Native Messaging integration

OCR.Space, XModule command-line OCR, their server-selection/language-discovery code, and Firefox-specific entry points are not part of the supported runtime.

## LM Studio setup

1. Install a **vision-capable** model in LM Studio. Text-only and embedding models cannot OCR images.
2. Open LM Studio's **Developer** tab and start the local server. The default address is `http://127.0.0.1:1234`.
3. Open `chrome://extensions`, enable **Developer mode**, and use **Load unpacked** to select this project directory.
4. Open the Copyfish options page. The only OCR engine is **LM Studio**.
5. Keep the base URL as `http://127.0.0.1:1234/v1`, or enter the equivalent URL for your local server.
6. Click **Test / Load models**, then select or enter the exact vision model identifier reported by LM Studio.
7. Select **English**, **Chinese Simplified**, or **Auto-Detect**. The optional API token is stored in `chrome.storage.local`, not synchronized.
8. Adjust the OCR prompt and maximum output tokens only if needed. Changes are saved when each field loses focus.

The extension sends `POST /v1/chat/completions` with a Base64 `image_url`. No OCR.Space API key is used. The default prompt requests GitHub-flavored Markdown, and the response adapter removes an optional enclosing Markdown code fence. The raw Markdown remains editable in the OCR textarea; the **Markdown** tab renders supported paragraphs, bold, italic, and GFM pipe tables.

## Manual test checklist

### Web content

1. Open a page containing clear English or Simplified Chinese text in an image.
2. Click the Copyfish toolbar icon and select the image area.
3. Confirm that the OCR result appears and that automatic copy still works if enabled.
4. Repeat with the other supported language.

### Desktop screenshot

1. Install and enable the existing Copyfish/XModule desktop screenshot helper and its native messaging host.
2. Use **Desktop Text Capture (Instant)** or the desktop recapture button.
3. Confirm that the screenshot appears and LM Studio returns the text.
4. The XModule screenshot file is retained at the native path returned by the helper; Copyfish no longer deletes it after reading the image.

### Error handling

- Stop the LM Studio server and confirm that the result area shows a connection error.
- Select a text-only model and confirm that the returned API/model error is visible.
- Verify that no OCR.Space or XModule OCR process is invoked.

## Implementation map

- `scripts/lm-studio-ocr.js`: standalone LM Studio request, response, timeout, and model-list handling.
- `scripts/background.js`: native screenshot/file transport and the only OCR messaging endpoint (`lmStudioOcr`).
- `scripts/cs.js`: existing capture/result flow with LM Studio as its sole OCR request path.
- `options.html` / `scripts/options.js`: LM Studio connection settings and English/Chinese language selection.
- `config/config.json`: LM Studio defaults and the two supported OCR languages.

LM Studio normally returns text without word coordinates, so OCR.Space-style text overlays are not available from this backend.
