# Compass Accounting

The website of Compass Accounting: a static site built with [Astro](https://astro.build). There is no database, tracker or third-party script, and fonts are served from the site itself.

## Run it

You need Node 22.12 or newer.

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # writes dist/
npm test           # after a build: links, layout, accessibility, navigation, form
npm run test:live  # the form in live mode, against a pretend server
npm run check      # types
```

The tests need Google Chrome on the computer. To run one part, add its name: `npm test -- form`. Parts: `html`, `layout`, `axe`, `use`, `form`. `layout` and `axe` also take a width: `npm test -- layout 360`.

## Change the content

| To change | Edit |
|---|---|
| Business name, contact details, portal address | `src/data/site.ts` |
| Services | `src/data/services.ts` |
| Who we help, commitments, process, questions | `src/data/firm.ts` |
| Example figures in the statement and charts | `src/data/figures.ts` (the build stops if they do not add up) |
| Articles | `src/content/insights/*.md` |
| Privacy notice and terms | `src/pages/privacy.astro`, `src/pages/terms.astro` |

**Add an article:** copy a file in `src/content/insights/`, rename it (the file name becomes the address) and edit the top section. If it states tax or labour rules, fill in `checked` and `sources`, and use official sources.

**Sharing images:** after changing a page's main heading or adding a page, run `npm run build && npm run og && npm run build`.

## Connect the consultation form

The form has nowhere to send enquiries yet. Until it does, it runs as a demonstration: it checks what people type, says plainly that nothing was sent, and sends nothing.

1. Choose a form service or your own endpoint that accepts a JSON `POST`, allows requests from this site's address and answers with a 2xx status only when the enquiry was accepted.
2. In Vercel, set `PUBLIC_FORM_ENDPOINT` to its full https address. The value is visible in the page, so it must not contain a secret.
3. If the endpoint is on another domain, add that domain to `connect-src` in `vercel.json`. Without this, browsers block the request.
4. Redeploy, send a real enquiry and confirm that it arrives.
5. Name the form service in the privacy notice.

Fields sent: `name`, `email`, `phone`, `type`, `business`, `service`, `message`, `method`, `consent` and `_gotcha`. `_gotcha` is a hidden trap for bots: the receiving side should discard any enquiry where it is filled in. Rate limiting and spam filtering also belong there.

People see a success message only after a 2xx answer. After an error or 15 seconds without an answer, they see a failure message and keep what they typed.

## Client login

There is no client portal. If the firm has one, put its https address in `portalUrl` in `src/data/site.ts` and "Client login" appears in the header, menu and footer. Do not use the enquiry form to collect financial documents.

## Before launch

These need an answer from the firm. The site marks them as drafts until `showDraftNotes` in `src/data/site.ts` is set to `false`.

- [ ] Legal business name, and whether "Compass Accounting" is correct
- [ ] Email, phone, WhatsApp, address and hours (now shown as "To be added")
- [ ] Which of the six draft services are really offered. Audit and company secretarial work are left out because they need a registration that nobody has confirmed
- [ ] Who we help, commitments, process steps and the answers to common questions
- [ ] The firm's story, people and qualifications, for the About page
- [ ] Form destination
- [ ] Privacy notice and terms, reviewed by a lawyer
- [ ] The three articles on Sri Lankan rules, reviewed by a qualified person. Check them again when rules change
- [ ] Final domain. Update it in `astro.config.mjs`, `public/robots.txt` and `tests/run.mjs`, then build again

Design notes are in [DESIGN.md](DESIGN.md) and licences in [CREDITS.md](CREDITS.md).
