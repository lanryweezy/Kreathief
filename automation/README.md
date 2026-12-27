# Kreathief Marketing Automation

Automated outreach, LinkedIn scraping, and personalized email campaigns.

## 🚀 Quick Start

```bash
# Install dependencies
npm install openai googleapis cheerio

# Set up environment variables (see below)
cp .env.example .env

# Run your first campaign
npm run outreach "design agency founders in Lagos" 50

# Track campaign performance
npm run outreach --list-campaigns
npm run outreach --track campaign_1234567890
```

## 🔑 Environment Variables

Add these to your `.env`:

```bash
# OpenAI (for email generation)
OPENAI_API_KEY=sk-...

# Firecrawl (for LinkedIn scraping)
FIRECRAWL_API_KEY=fc-...

# Gmail API (for sending emails)
GMAIL_CLIENT_ID=...
GMAIL_CLIENT_SECRET=...
GMAIL_REFRESH_TOKEN=...

# Hunter.io (optional - for finding emails)
HUNTER_API_KEY=...

# Supabase (for tracking)
SUPABASE_URL=https://...
SUPABASE_ANON_KEY=...
```

## 📧 Gmail API Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project: "Kreathief Outreach"
3. Enable Gmail API
4. Create OAuth 2.0 credentials:
   - Application type: Desktop app
   - Download JSON
5. Run the auth flow to get refresh token:

```bash
# Install Google auth CLI
npm install -g google-auth-cli

# Get refresh token
google-auth-cli \
  --client-id YOUR_CLIENT_ID \
  --client-secret YOUR_CLIENT_SECRET \
  --scope https://www.googleapis.com/auth/gmail.send \
  --scope https://www.googleapis.com/auth/gmail.readonly
```

6. Copy the refresh token to `.env`

## 🔍 Firecrawl Setup

1. Sign up at [firecrawl.dev](https://firecrawl.dev)
2. Get API key from dashboard
3. Add to `.env` as `FIRECRAWL_API_KEY`

## 🎯 Predefined Campaign Templates

```bash
# Lagos design agencies (50 emails)
npm run outreach --template agency-lagos

# SaaS founders using Figma (100 emails)
npm run outreach --template saas-figma

# Marketing managers at YC startups (100 emails)
npm run outreach --template marketing-startups

# Freelance designers on Upwork (200 emails)
npm run outreach --template freelance-designers

# Ecommerce brands on Shopify (150 emails)
npm run outreach --template ecommerce-shopify

# Social media managers at tech companies (100 emails)
npm run outreach --template social-media-managers
```

## 📊 Expected Results

Based on cold email benchmarks:

| Metric              | Rate | Example (50 emails) | Revenue Impact |
| ------------------- | ---- | ------------------- | -------------- |
| **Emails Sent**     | 100% | 50                  | -              |
| **Open Rate**       | 40%  | 20                  | -              |
| **Reply Rate**      | 10%  | 5                   | -              |
| **Conversion Rate** | 2%   | 1                   | $10/mo         |
| **Monthly Revenue** | -    | -                   | **$10 MRR**    |

**Scale to 1,000 emails/month:**

- 400 opens
- 100 replies
- 20 conversions
- **$200 MRR** (20 × $10/mo)

**Scale to 5,000 emails/month:**

- 2,000 opens
- 500 replies
- 100 conversions
- **$1,000 MRR** (100 × $10/mo)

## 🛠️ How It Works

### 1. LinkedIn Scraping

```typescript
const scraper = new LinkedInScraper();
const profiles = await scraper.searchProfiles('design agency founders in Lagos', 50);
```

Firecrawl finds and scrapes LinkedIn profiles matching your criteria.

### 2. Email Finding

```typescript
const finder = new EmailFinder();
const email = await finder.findEmail(profile); // Uses Hunter.io
const isValid = await finder.verifyEmail(email); // Avoid bounces
```

Hunter.io finds verified work emails from LinkedIn profiles.

### 3. AI Personalization

```typescript
const generator = new EmailGenerator();
const email = await generator.generateEmail(profile);
```

OpenAI GPT-4 writes personalized emails referencing:

- Their company
- Their title/role
- Recent LinkedIn activity
- Location (e.g., Lagos)

**Example output:**

```
Subject: Quick question about [Company]

Hi Sarah,

Saw you're running design at [Company] in Lagos. We built
Kreathief for teams tired of Canva's $18/mo + credit limits.

40 AI models, unlimited credits, $10/mo. Want to try it?

Lanre, Founder @ Kreathief
```

### 4. Email Sending

```typescript
const sender = new GmailSender();
await sender.sendEmail(email); // Via Gmail API
```

Sends via your Gmail account with:

- Tracking pixel for opens
- 1-minute delays (avoid spam filters)
- 50 emails/day limit (safe for new accounts)

### 5. Tracking

```typescript
// Email opens tracked via 1x1 pixel
<img src="https://kreathief.com/api/track/email-open?id=campaign_123&profile=..." />

// Replies tracked via Gmail API
const replies = await sender.checkReplies(sentEmails);
```

Dashboard shows:

- Open rate (40% benchmark)
- Reply rate (10% benchmark)
- Conversion rate (2% benchmark)

## 🔐 Safety & Compliance

### Gmail Sending Limits

- **New accounts:** 50 emails/day
- **Established accounts:** 500 emails/day
- **Warm-up:** Increase slowly (10/day → 50/day over 2 weeks)

### Avoid Spam Filters

- ✅ Personalized emails (AI mentions company/role)
- ✅ 1-minute delays between sends
- ✅ Short emails (3-4 sentences)
- ✅ No spam words ("free", "guarantee", "act now")
- ✅ No mass BCCs (sent individually)
- ❌ Don't send 500 emails on day 1

### GDPR/Privacy

- ✅ Public LinkedIn data only (no scraping private profiles)
- ✅ Emails found via public records (Hunter.io)
- ✅ One-click unsubscribe in footer
- ✅ No selling/sharing emails
- ❌ Don't scrape EU residents without consent

### Unsubscribe Footer

Every email includes:

```
---
Unsubscribe: https://kreathief.com/unsubscribe?email=...
```

## 📈 Scaling Strategy

### Month 1: Manual Testing (50 emails/week)

- Send 10 emails/day manually
- Test messaging variants
- Track open/reply rates
- Goal: 2-3 conversions

### Month 2: Automated Campaigns (200 emails/week)

- Run 4 campaigns/week (50 emails each)
- Warm up Gmail account gradually
- A/B test subject lines
- Goal: 10 conversions ($100 MRR)

### Month 3: Scale to 1,000 emails/month

- 50 emails/day (Mon-Fri)
- Multiple campaigns in parallel
- Hire VA to handle replies
- Goal: 20 conversions ($200 MRR)

### Month 6: Scale to 5,000 emails/month

- Use multiple Gmail accounts (5 accounts × 100 emails/day)
- Automate follow-ups
- Build reply bot (AI responds to common questions)
- Goal: 100 conversions ($1,000 MRR)

## 🎯 Target Audiences (Best Performers)

Based on outreach benchmarks:

| Audience                  | Open Rate | Reply Rate | Conversion | Why It Works                          |
| ------------------------- | --------- | ---------- | ---------- | ------------------------------------- |
| **Design agencies**       | 45%       | 12%        | 3%         | Direct pain point (Figma/Canva costs) |
| **SaaS founders**         | 40%       | 10%        | 2.5%       | Need marketing assets fast            |
| **Marketing managers**    | 35%       | 8%         | 2%         | Always looking for tools              |
| **Freelance designers**   | 50%       | 15%        | 4%         | Price-sensitive, tech-savvy           |
| **Ecommerce brands**      | 30%       | 6%         | 1.5%       | Need product images/ads               |
| **Social media managers** | 38%       | 9%         | 2%         | Need content creation tools           |

**Best ROI:** Freelance designers (4% conversion, $40 MRR per 100 emails)

## 🔄 Follow-Up Sequences

Automated follow-ups increase conversions by 50%:

### Day 0: Initial Email

```
Subject: Quick question about [Company]

Hi [Name],

Saw you're running design at [Company]. We built Kreathief
for teams tired of Canva's $18/mo + credit limits.

40 AI models, unlimited credits, $10/mo. Want to try it?

Lanre
```

### Day 3: Follow-Up (If Opened, No Reply)

```
Subject: Re: Quick question about [Company]

Hey [Name],

Saw you opened my email about Kreathief. Still interested?

Happy to send you a 7-day trial — no credit card needed.

Lanre
```

### Day 7: Final Follow-Up (If Still No Reply)

```
Subject: Last one, I promise

[Name],

Not sure if you saw my emails about unlimited AI design
credits. If you're not interested, no worries.

If you are, just reply "YES" and I'll send you a trial.

Lanre
```

**Conversion lift:** +50% (3% → 4.5%)

## 📊 Dashboard (Coming Soon)

Build a dashboard to track campaigns:

```bash
npm run dev
# Visit http://localhost:3000/dashboard/outreach
```

Shows:

- Active campaigns
- Open/reply rates
- Revenue per campaign
- Best-performing audiences
- Email templates A/B test results

## 🛑 Troubleshooting

### "Gmail API error: Insufficient permissions"

- Re-run auth flow with correct scopes
- Check refresh token in `.env`

### "Firecrawl rate limit exceeded"

- Upgrade Firecrawl plan (free tier: 100 scrapes/mo)
- Add delays between scrapes

### "Hunter.io email not found"

- Try alternative email finders (Apollo, Clearbit)
- Manually find emails on company websites

### "Low open rates (<20%)"

- Improve subject lines (shorter, more curiosity)
- Warm up Gmail account (send fewer emails/day)
- Check spam folder

### "High bounce rate (>5%)"

- Verify emails before sending (Hunter.io verification)
- Remove generic emails (info@, hello@)

## 💡 Pro Tips

1. **Best send times:** Tuesday-Thursday, 9-11 AM recipient's timezone
2. **Subject lines:** 5-7 words, ask a question, NO all caps
3. **Email length:** 3-4 sentences max (mobile-friendly)
4. **Personalization:** Mention their company in first sentence
5. **CTA:** Soft ask ("Want to try it?" vs "Sign up now")
6. **Follow-ups:** Wait 3 days, add new value, make it easy to say YES or NO
7. **Unsubscribes:** Respect them immediately (avoid spam complaints)

## 📚 Resources

- [Cold Email Masterclass](https://www.youtube.com/watch?v=...)
- [Gmail API Docs](https://developers.google.com/gmail/api)
- [Firecrawl Docs](https://docs.firecrawl.dev)
- [Hunter.io API](https://hunter.io/api-documentation)
- [GDPR Compliance](https://gdpr.eu/)

## 🚀 Next Steps

1. ✅ Set up environment variables
2. ✅ Run database migration (`supabase db push`)
3. ✅ Run first test campaign (10 emails)
4. ✅ Check open/reply rates
5. ✅ Scale to 50 emails/day
6. ✅ Build dashboard
7. ✅ Hire VA to handle replies
8. ✅ Scale to 1,000+ emails/month

**Expected Timeline to $1,450 MRR:** 3-6 months (scaling from 50 → 5,000 emails/month)
