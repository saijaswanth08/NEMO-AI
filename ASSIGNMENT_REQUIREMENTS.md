# NEMO AI assignment checklist

Reviewed 16 December 2026. Boxes track verification. Unchecked items include implemented flows awaiting live or on-device verification. See TESTING.md for evidence and DEMO.md for submission steps.

[Organizer brief](https://humanity-founders.notion.site/hackathon-assignment-nemo-ai) · [Loom](https://www.loom.com/share/d2516810f55f403a9d792c228d2013c1) · [Reference app](https://kip-black-six.vercel.app/)

## Source checks
- [x] Read the public Notion text and identify both supplied images.
- [x] Read the Loom summary.
- [x] Reviewed supplied Loom transcript through 10:25. Target Sunday Dec 20 end of day, latest Monday Dec 21 noon inferred from release week. Timezone unspecified. Visuals unverified.
- [ ] Review the embedded reference MP4 when available. Its player did not render. Reference layouts are optional.

## Entry and identity
- [ ] Introduce Nemo and the money management benefit through a polished splash and welcome.
- [ ] Support registration, returning login, basic profile setup and an isolated personal workspace.
- [ ] Integrate [first original](https://humanity-founders.notion.site/image/attachment%3A3fb5162e-db75-4002-bc62-90828024643d%3A3fb5162e-db75-4002-bc62-90828024643d.png?table=block&id=437ae870-acf5-8183-bb8e-cfcbc5a54df5&spaceId=68b0cdf6-a187-4a3d-b12f-58da7021cd8d&width=580&userId=&cache=v2&imgBuildSrc=requestProxiedImageUrl) and [second original](https://humanity-founders.notion.site/image/attachment%3A4e23eb62-e082-417d-854e-c6747c53e071%3A4e23eb62-e082-417d-854e-c6747c53e071.png?table=block&id=437ae870-acf5-81c3-b160-fdf02c32ac5b&spaceId=68b0cdf6-a187-4a3d-b12f-58da7021cd8d&width=580&userId=&cache=v2&imgBuildSrc=requestProxiedImageUrl) throughout the experience. Keep the supplied character recognizable.
- [ ] Animate reactions and interactions. Consider welcome, dashboard guidance, chat processing and goal celebrations.

## Guided setup
- [ ] Offer manual and voice input, editable answers and resumable sections.
- [ ] Ask name, age or range, employment and applicable occupation.
- [ ] Capture monthly or annual earnings, primary and extra sources and pay schedule.
- [ ] Cover housing, groceries, transport, bills and utilities, shopping, entertainment, subscriptions, healthcare and other ongoing expenses.
- [ ] Record savings, debt balance, monthly payments and other commitments.
- [ ] Ask about goals and current challenges such as saving, debt, overspending or paycheck allocation.
- [ ] Allow completion without a statement.
- [ ] Offer latest PDF selection, preview, upload progress, processing status and useful failure messages.
- [ ] Extract dates, descriptions and amounts. Classify inflows and outflows, categorize and summarize.
- [ ] Allow review and correction. Merge approved results and answers into a stored structured profile.

## Everyday finances
- [ ] Open a personalized dashboard after setup. Clearly label recorded, estimated and calculated figures.
- [ ] Consider income, expenses, balance, savings, category breakdown, spending plan, recent activity, goal progress, insights and a Nemo shortcut. Individual widgets are suggestions.
- [ ] Add, change and remove income with amount, source and frequency.
- [ ] Add, change and remove expenses with amount, category, date and description. Filter by category and period.
- [ ] Set monthly and category limits. Show spending and remaining amounts.
- [ ] Create savings targets and track progress.
- [ ] Reflect edits in dashboard totals and subsequent AI answers.

## Nemo conversations
- [ ] Answer naturally from the current profile and transactions. Avoid fabricated figures and ask for missing details.
- [ ] Retain conversational context across follow-ups and resumed threads. Give specific next steps.
- [ ] Check questions about remaining money, top expenses, saving per paycheck, affordability, subscriptions, cost reduction, commitments and spending versus earnings.
- [ ] Identify personal patterns in chat or on the dashboard, such as recurring charges and budget overruns.
- [ ] Persist, list, reopen, continue, start and delete conversations.
- [x] At 05:29 profile actions are an enhancement. Bank connection is optional (07:40). Voice onboarding and PDF import are priorities. Auth placement is flexible. Keep dashboard focused on the next action.

## Navigation and retention
- [ ] Make dashboard, finances, budgets, Nemo and settings easy to reach.
- [ ] Support configurable reminders and alerts. Suggested events include monthly budget reviews, goal check-ins, limit warnings and monthly summaries.
- [ ] Test closed-app delivery and tap navigation where supported.
- [ ] Provide profile and finance editing, account management, notification preferences, history controls, privacy information and logout.

## Engineering and evaluation
- [ ] Deliver a working React Native Expo mobile prototype with backend and database. Use Node.js per the main brief. Later technology examples allow alternatives.
- [ ] Demonstrate real authentication, persistence, PDF processing, financial editing, contextual chat, retained history and reminders end to end.
- [ ] Review product judgment, creative improvements, everyday usefulness, friendly premium design, clear financial visuals and trustworthy labels.
- [ ] Check spacing, typography, colors, navigation, character expression, motion, transitions, haptics, loading, empty and failure states.
- [ ] Prioritize smooth working flows and effective AI tool use. Maintain respectful and consistent participation.

## Organizer submission
- [ ] Record a complete walkthrough. Shortlisting starts with the video. Include voiceover explaining design decisions, show PDF import and voice entry. APK and TestFlight have equal standing. Never submit code.
- [ ] Provide the Android APK and video via the [submission group](https://t.me/+4h6HXYFzXJJlNjhl). Keep source private. The brief lists TestFlight as an alternative and anticipates it for the final stage.
- [ ] Verify final-stage TestFlight logistics with the team if selected.

## Additional project requests from the candidate
- [ ] Verify package, license and model compatibility. Use TypeScript, Expo Router, Reanimated, Lucide, appropriate Skia and storage, Express, Groq and Supabase/PostgreSQL as needed.
- [ ] Apply accessible dark styling and responsive layouts. Test keyboard, scrolling and small screens.
- [ ] Keep secrets server-side, ignore local environment files, provide placeholders, validate inputs, limit requests and avoid sensitive logs.
- [ ] Verify real AI, cancellation, retries, network failures, lint, types, API tests, interactions and Android behavior. Document results.
- [ ] Configure EAS and a reachable secure backend. Verify standalone install on a physical Android device without Expo Go or embedded secrets.
- [x] Prepare private Git-ready mobile and backend sources, README, architecture, setup, API and deployment notes, test report, demo script and submission checklist.
