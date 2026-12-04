# Ile-Ife Nigeria Stake YSA Wrapped

Your **Ile-Ife Nigeria Stake YSA** WhatsApp group's year in review, adapted from [Ferousco-dev/lookback](https://github.com/Ferousco-dev/lookback). Built for Tuesday & Friday gathering energy and celebrating the historic year Ile-Ife Nigeria Stake grew to birth Osogbo Stake.

It runs locally and builds a single self-contained HTML file. Your chat is never uploaded unless you optionally enable OpenAI or Gemini.

_Unofficial member-made project. Not affiliated with WhatsApp, Meta, or officially produced by The Church of Jesus Christ of Latter-day Saints._

## Export your chat

In WhatsApp, open the Ile-Ife Nigeria Stake YSA group, tap ⋮ (or the group name on iPhone) → More → **Export chat** →
**Without media**. You'll get a `.txt` file, or a `.zip` on iPhone.

## Make your Stake YSA Wrapped

You need Node.js 22 or newer.

```shell
$ npm install
$ cp .env.example .env      # add OPENAI_API_KEY (GPT-5.4 family) or VITE_GEMINI_API_KEY
```

Put your exported chat in the `chats/` folder, then run:

```shell
$ npm run wrap
```

That reads the newest chat in `chats/` and writes one file, `websites/<group-name>/index.html`,
with every slide and the group's data inside it. Double-click it to watch, send it to the group,
or put it on any static host.

Options:
- `npm run wrap -- --model gpt-5.4-mini` — pick any GPT-5.4 family model (`gpt-5.4`, `gpt-5.4-mini`, `gpt-5.4-nano`)
- `npm run wrap -- --no-ai` — skip AI and use built-in fallback copy
- `npm run wrap -- --members chats/queens.txt` — generate a checklist so you can mark sisters for the *Sisters of the group* slide

Without an API key, every slide still gets plain text; the words of the year, fellowship crews, and personalized AI awards slides use OpenAI (GPT-5.4) or Gemini.

## Development

```shell
$ npm test
$ npm run typecheck
$ npm run sample     # writes a made-up Ile-Ife Stake YSA chat to chats/ for testing
$ npm run inspect -- path/to/chat.txt --ai
$ npm run dev        # live-edit the slides against the last generated data
```

`inspect` prints what YSA Wrapped found in a chat and every slide it would show. Add `--ai` to
include OpenAI/Gemini (one call, then cached).

## Privacy

- The chat is processed locally and never uploaded except the scrubbed summary sent to your chosen AI provider (OpenAI or Gemini) when AI is enabled.
- `OPENAI_API_KEY` is CLI-only and is never bundled into the generated HTML website.
- Slides never quote a message: any AI text that repeats six words in a row from the chat is
  thrown away.
- Members saved as phone numbers are shown as `### *** 1234`.
- People who never post only ever appear as a number.
- The generated website contains members' names and counts, never messages. Share it with
  the group, not publicly, unless everyone is happy with that.

## License

[MIT](./LICENSE)
