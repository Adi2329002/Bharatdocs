# BharatDocs
**A word processor for Indian languages, in your web browser.** Write in your own script, work together live, and use the whole app in your own language.

Website: **[www.bharatdocs.org](https://www.bharatdocs.org)** (opening soon)

![A Hindi document with a table of five Indian scripts, open in the BharatDocs editor](docs/images/editor.png)

## What It Is
Most word processors are made for English first. BharatDocs starts with India: its scripts, its languages, and people who type on an English keyboard. There is nothing to install. Open the website, create an account and start writing.

It is made for students, teachers, offices, and anyone who writes in more than one language.

## What You Can Do
- **Type in English letters, write in your script.** `namaste` becomes नमस्ते as you type.
- **Translate from English into 14 Indian languages,** sentence by sentence while you type, or a whole document at once. Headings, tables and pictures stay in place.
- **Write together.** Share a document by email and see each other's changes and cursors live.
- **Use familiar tools.** A ribbon with styles, tables, pictures, charts, footnotes, find and replace, page layout and earlier versions.
- **Check your spelling** in 12 languages.
- **Ask AI** to write, rewrite or summarize, and to check grammar.
- **Speak instead of typing,** and have your text read aloud.
- **Start from a template:** resume, letter, project proposal or meeting notes.
- **Take your work with you** as a PDF, web page or plain text.
- **Keep your account safe** with two-factor login.

## In Your Language
The language menu changes the whole app, not only the document: English, Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Urdu (right to left), Kannada, Odia, Malayalam, Punjabi, Assamese, Nepali, Sanskrit and Sinhala.

![The document overview in Tamil, in dark mode](docs/images/dashboard-tamil-dark.png)

Native speakers have not checked the screen texts yet, so corrections are welcome. They are in [`frontend/src/translations/`](frontend/src/translations), one file per language.

## More Pictures
| Login | Your documents |
| --- | --- |
| ![Login page with a greeting in an Indian arch](docs/images/login.png) | ![Document overview with templates](docs/images/dashboard.png) |

## Built With
BharatDocs is built with open-source tools and runs on its own server. Documents are kept in its own database, and the AI models run on the server too, not at an outside AI company.

| Part | Tool | Why |
| --- | --- | --- |
| Web pages | Next.js, React, TypeScript | Fast first load, and one language for the whole project |
| Look | Tailwind CSS, shadcn/ui (Radix), Lucide icons | Menus and dialogs that work with keyboard and screen readers |
| Editor | TipTap (ProseMirror) | Rich text, tables and pictures, and easy to extend with our own tools |
| Working together live | Yjs, Hocuspocus | People can type at the same time without overwriting each other |
| API | Hono on Node.js | Small and quick |
| Database | PostgreSQL, Drizzle | Reliable storage; Drizzle also applies database changes on start |
| Login | Better Auth | Passwords, two-factor codes, Google and Microsoft, all kept in our own database |
| Emails | Nodemailer | Works with any mail server |
| Typing in Indian scripts | Sanscript | Turns `namaste` into नमस्ते in the browser. It changes letters, not meaning |
| Spelling | Hunspell, LibreOffice dictionaries | 12 languages, checked on the server |
| Fonts | Noto, Tiro and others, from Fontsource | Every Indian script looks right, with no call to an outside font service |
| Translation | IndicTrans2 by AI4Bharat, with bhashantar and CTranslate2 (Python) | A small model made for Indian languages; needs no graphics card |
| Writing help, grammar | Ollama | Runs an open AI model on our own server |
| Voice typing | whisper.cpp | Speech to text without an outside service |
| Web server | nginx | The one public entry point |
| Running it | Docker Compose | One command starts everything |
| Checks and updates | GitHub Actions | Tests every change and builds the images |

## For Developers
The code is in `frontend/` (web app), `backend/` (API, login and live editing), `translator/` (translation) and `deployment/` (server setup). To run your own copy, see the [setup guide](deployment/README.md).
