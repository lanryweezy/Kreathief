/**
 * Auto-Personalized Outreach Engine
 *
 * Scrapes LinkedIn profiles, generates personalized emails with AI,
 * sends via Gmail API, tracks opens/replies.
 *
 * Expected Impact: $1,450 MRR from 50 conversions @ $29/mo
 */

import OpenAI from 'openai';
import { google } from 'googleapis';
import * as cheerio from 'cheerio';

// ============================================================================
// TYPES
// ============================================================================

interface LinkedInProfile {
  url: string;
  name: string;
  title: string;
  company: string;
  location: string;
  about: string;
  recentActivity?: string[];
  email?: string; // Found via Hunter.io, Apollo, or manual
}

interface EmailCampaign {
  id: string;
  targetAudience: string; // "Design agency founders in Lagos"
  profiles: LinkedInProfile[];
  emailsSent: number;
  opensTracked: number;
  repliesReceived: number;
  conversions: number;
  createdAt: Date;
}

interface PersonalizedEmail {
  to: string;
  subject: string;
  body: string;
  trackingPixel: string;
  profileUrl: string;
  sentAt?: Date;
  openedAt?: Date;
  repliedAt?: Date;
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const config = {
  openai: {
    apiKey: process.env.OPENAI_API_KEY!,
    model: 'gpt-4o', // Fast, good for email generation
  },
  gmail: {
    clientId: process.env.GMAIL_CLIENT_ID!,
    clientSecret: process.env.GMAIL_CLIENT_SECRET!,
    redirectUri: 'http://localhost:3000/auth/callback',
    refreshToken: process.env.GMAIL_REFRESH_TOKEN!,
  },
  firecrawl: {
    apiKey: process.env.FIRECRAWL_API_KEY!,
    baseUrl: 'https://api.firecrawl.dev/v1',
  },
  hunter: {
    apiKey: process.env.HUNTER_API_KEY, // Optional: find emails
  },
  limits: {
    emailsPerDay: 50, // Gmail sending limit for new accounts
    emailsPerHour: 10,
    minDelayBetweenEmails: 60000, // 1 minute (avoid spam flags)
  },
  tracking: {
    domain: process.env.APP_URL || 'https://kreathief.com',
    pixelEndpoint: '/api/track/email-open',
  },
};

// ============================================================================
// LINKEDIN SCRAPING (via Firecrawl)
// ============================================================================

class LinkedInScraper {
  /**
   * Scrape a LinkedIn profile URL using Firecrawl
   * Falls back to public profile view if behind login wall
   */
  async scrapeProfile(linkedinUrl: string): Promise<LinkedInProfile> {
    try {
      const response = await fetch(`${config.firecrawl.baseUrl}/scrape`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.firecrawl.apiKey}`,
        },
        body: JSON.stringify({
          url: linkedinUrl,
          formats: ['markdown', 'html'],
          onlyMainContent: true,
        }),
      });

      const data = await response.json();
      const markdown = data.data?.markdown || '';
      const html = data.data?.html || '';

      // Parse profile data from markdown/HTML
      const profile = this.parseLinkedInProfile(linkedinUrl, markdown, html);
      return profile;
    } catch (error) {
      console.error(`Failed to scrape ${linkedinUrl}:`, error);
      throw error;
    }
  }

  /**
   * Search for profiles matching criteria
   * Example: "Design agency founders in Lagos"
   */
  async searchProfiles(query: string, limit = 50): Promise<string[]> {
    // Use Firecrawl search to find LinkedIn profiles
    const response = await fetch(`${config.firecrawl.baseUrl}/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.firecrawl.apiKey}`,
      },
      body: JSON.stringify({
        query: `site:linkedin.com/in ${query}`,
        limit,
        scrapeOptions: {
          formats: ['markdown'],
          onlyMainContent: true,
        },
      }),
    });

    const data = await response.json();
    const urls = data.data?.map((result: any) => result.url) || [];
    return urls.filter((url: string) => url.includes('linkedin.com/in/'));
  }

  /**
   * Parse LinkedIn profile from scraped content
   */
  private parseLinkedInProfile(url: string, markdown: string, html: string): LinkedInProfile {
    // Extract name (usually first heading)
    const nameMatch = markdown.match(/^#\s+(.+)/m);
    const name = nameMatch ? nameMatch[1] : 'User';

    // Extract title (usually second line or "Headline")
    const titleMatch = markdown.match(/(?:Headline|Title):\s*(.+)/i);
    const title = titleMatch ? titleMatch[1] : '';

    // Extract company
    const companyMatch = markdown.match(/(?:Company|Current):\s*(.+)/i);
    const company = companyMatch ? companyMatch[1] : '';

    // Extract location
    const locationMatch = markdown.match(/(?:Location):\s*(.+)/i);
    const location = locationMatch ? locationMatch[1] : '';

    // Extract about section
    const aboutMatch = markdown.match(/(?:About|Summary):\s*(.+?)(?:\n\n|$)/is);
    const about = aboutMatch ? aboutMatch[1].trim() : '';

    // Extract recent activity (posts, articles)
    const activityMatches = markdown.match(/(?:Activity|Posts):\s*(.+?)(?:\n\n|$)/is);
    const recentActivity = activityMatches ? activityMatches[1].split('\n').filter(Boolean) : [];

    return {
      url,
      name,
      title,
      company,
      location,
      about,
      recentActivity,
    };
  }
}

// ============================================================================
// EMAIL FINDER (via Hunter.io or Apollo)
// ============================================================================

class EmailFinder {
  /**
   * Find email for a LinkedIn profile using Hunter.io
   */
  async findEmail(profile: LinkedInProfile): Promise<string | null> {
    if (!config.hunter.apiKey) {
      console.warn('Hunter.io API key not configured');
      return null;
    }

    try {
      // Extract first/last name
      const nameParts = profile.name.split(' ');
      const firstName = nameParts[0];
      const lastName = nameParts[nameParts.length - 1];

      // Extract domain from company name (heuristic)
      const domain = this.guessDomain(profile.company);

      const response = await fetch(
        `https://api.hunter.io/v2/email-finder?domain=${domain}&first_name=${firstName}&last_name=${lastName}&api_key=${config.hunter.apiKey}`
      );

      const data = await response.json();
      return data.data?.email || null;
    } catch (error) {
      console.error('Email finder error:', error);
      return null;
    }
  }

  /**
   * Guess company domain from name
   */
  private guessDomain(companyName: string): string {
    // Simple heuristic: lowercase, remove spaces, add .com
    return companyName.toLowerCase().replace(/\s+/g, '') + '.com';
  }

  /**
   * Verify email exists (avoid bounces)
   */
  async verifyEmail(email: string): Promise<boolean> {
    if (!config.hunter.apiKey) {
      return true;
    } // Skip verification

    try {
      const response = await fetch(
        `https://api.hunter.io/v2/email-verifier?email=${email}&api_key=${config.hunter.apiKey}`
      );

      const data = await response.json();
      const result = data.data?.result || 'undeliverable';
      return result === 'deliverable' || result === 'risky';
    } catch (error) {
      console.error('Email verification error:', error);
      return false; // Skip unverified emails
    }
  }
}

// ============================================================================
// AI EMAIL GENERATOR (via OpenAI)
// ============================================================================

class EmailGenerator {
  private openai: OpenAI;

  constructor() {
    this.openai = new OpenAI({ apiKey: config.openai.apiKey });
  }

  /**
   * Generate personalized email based on LinkedIn profile
   */
  async generateEmail(profile: LinkedInProfile): Promise<Omit<PersonalizedEmail, 'to' | 'trackingPixel'>> {
    const prompt = `You are a friendly, helpful founder reaching out to ${profile.name}, ${profile.title} at ${profile.company}.

Profile context:
- Name: ${profile.name}
- Title: ${profile.title}
- Company: ${profile.company}
- Location: ${profile.location}
- About: ${profile.about}
- Recent activity: ${profile.recentActivity?.join(', ') || 'None'}

Write a SHORT, personalized cold email (3-4 sentences max) introducing Kreathief:
- Kreathief is an AI design tool with 40+ models (FLUX, Recraft, Ideogram)
- Unlike Canva/Figma, we have UNLIMITED AI credits (no credit counting)
- Outputs are EDITABLE vectors (not locked PNGs like Midjourney)
- Price: $10/mo (vs Figma $16, Canva $18)

Rules:
1. Reference something SPECIFIC from their profile (company, title, location, or recent activity)
2. Keep it conversational, NOT salesy
3. Focus on ONE benefit relevant to their role
4. End with a soft CTA: "Want to try it?" or "Should I send you a trial?"
5. NO generic "I hope this email finds you well" garbage
6. Sign as "Lanre, Founder @ Kreathief"

Output JSON:
{
  "subject": "short, curiosity-driven subject line (5-7 words)",
  "body": "email body (3-4 sentences)"
}`;

    const response = await this.openai.chat.completions.create({
      model: config.openai.model,
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0.9, // High creativity for variety
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');
    return {
      subject: result.subject || `Quick question about ${profile.company}`,
      body: result.body || '',
      profileUrl: profile.url,
    };
  }

  /**
   * Generate follow-up email if no reply after 3 days
   */
  async generateFollowUp(
    profile: LinkedInProfile,
    originalEmail: PersonalizedEmail
  ): Promise<Omit<PersonalizedEmail, 'to' | 'trackingPixel'>> {
    const prompt = `You sent this email to ${profile.name} 3 days ago:

Subject: ${originalEmail.subject}
Body: ${originalEmail.body}

They opened it but didn't reply. Write a SHORT follow-up (2-3 sentences):
1. No "just checking in" or "bumping this up"
2. Add NEW value or angle (e.g., "Saw you posted about X...")
3. Make it easy to reply with YES or NO
4. Sign as "Lanre"

Output JSON:
{
  "subject": "Re: ${originalEmail.subject}",
  "body": "follow-up body (2-3 sentences)"
}`;

    const response = await this.openai.chat.completions.create({
      model: config.openai.model,
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0.8,
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');
    return {
      subject: result.subject,
      body: result.body,
      profileUrl: profile.url,
    };
  }
}

// ============================================================================
// GMAIL SENDER (via Gmail API)
// ============================================================================

class GmailSender {
  private gmail: any;

  constructor() {
    const oauth2Client = new google.auth.OAuth2(
      config.gmail.clientId,
      config.gmail.clientSecret,
      config.gmail.redirectUri
    );

    oauth2Client.setCredentials({
      refresh_token: config.gmail.refreshToken,
    });

    this.gmail = google.gmail({ version: 'v1', auth: oauth2Client });
  }

  /**
   * Send email via Gmail API
   */
  async sendEmail(email: PersonalizedEmail): Promise<boolean> {
    try {
      // Add tracking pixel to body
      const bodyWithTracking = `${email.body}\n\n<img src="${email.trackingPixel}" width="1" height="1" />`;

      // Create email message
      const message = [
        'Content-Type: text/html; charset=utf-8',
        'MIME-Version: 1.0',
        `To: ${email.to}`,
        `Subject: ${email.subject}`,
        '',
        bodyWithTracking,
      ].join('\n');

      const encodedMessage = Buffer.from(message)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      await this.gmail.users.messages.send({
        userId: 'me',
        requestBody: {
          raw: encodedMessage,
        },
      });

      console.log(`✅ Sent email to ${email.to}: ${email.subject}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send email to ${email.to}:`, error);
      return false;
    }
  }

  /**
   * Check for replies to sent emails
   */
  async checkReplies(sentEmails: PersonalizedEmail[]): Promise<PersonalizedEmail[]> {
    try {
      const response = await this.gmail.users.messages.list({
        userId: 'me',
        q: 'is:inbox is:unread',
        maxResults: 50,
      });

      const messages = response.data.messages || [];
      const repliedEmails: PersonalizedEmail[] = [];

      for (const message of messages) {
        const details = await this.gmail.users.messages.get({
          userId: 'me',
          id: message.id,
        });

        const from = details.data.payload.headers.find((h: any) => h.name === 'From')?.value;

        const matchedEmail = sentEmails.find((e) => from?.includes(e.to));

        if (matchedEmail) {
          matchedEmail.repliedAt = new Date();
          repliedEmails.push(matchedEmail);
        }
      }

      return repliedEmails;
    } catch (error) {
      console.error('Failed to check replies:', error);
      return [];
    }
  }
}

// ============================================================================
// CAMPAIGN MANAGER (Orchestration)
// ============================================================================

class OutreachCampaignManager {
  private scraper: LinkedInScraper;
  private emailFinder: EmailFinder;
  private emailGenerator: EmailGenerator;
  private gmailSender: GmailSender;

  constructor() {
    this.scraper = new LinkedInScraper();
    this.emailFinder = new EmailFinder();
    this.emailGenerator = new EmailGenerator();
    this.gmailSender = new GmailSender();
  }

  /**
   * Run a full outreach campaign
   */
  async runCampaign(targetAudience: string, maxEmails = 50): Promise<EmailCampaign> {
    console.log(`🚀 Starting campaign: ${targetAudience}`);

    const campaign: EmailCampaign = {
      id: `campaign_${Date.now()}`,
      targetAudience,
      profiles: [],
      emailsSent: 0,
      opensTracked: 0,
      repliesReceived: 0,
      conversions: 0,
      createdAt: new Date(),
    };

    // Step 1: Find LinkedIn profiles
    console.log('🔍 Searching LinkedIn profiles...');
    const profileUrls = await this.scraper.searchProfiles(targetAudience, maxEmails * 2);
    console.log(`Found ${profileUrls.length} profiles`);

    // Step 2: Scrape profiles
    console.log('📄 Scraping profiles...');
    for (const url of profileUrls.slice(0, maxEmails)) {
      try {
        const profile = await this.scraper.scrapeProfile(url);
        campaign.profiles.push(profile);

        // Rate limit: 1 scrape per second
        await this.sleep(1000);
      } catch (error) {
        console.error(`Skipping ${url}:`, error);
      }
    }

    console.log(`✅ Scraped ${campaign.profiles.length} profiles`);

    // Step 3: Find emails
    console.log('📧 Finding emails...');
    for (const profile of campaign.profiles) {
      const email = await this.emailFinder.findEmail(profile);
      if (email) {
        const isValid = await this.emailFinder.verifyEmail(email);
        if (isValid) {
          profile.email = email;
        }
      }
      await this.sleep(500); // Rate limit Hunter.io
    }

    const profilesWithEmails = campaign.profiles.filter((p) => p.email);
    console.log(`✅ Found ${profilesWithEmails.length} valid emails`);

    // Step 4: Generate & send emails
    console.log('✍️ Generating personalized emails...');
    for (const profile of profilesWithEmails.slice(0, config.limits.emailsPerDay)) {
      try {
        // Generate email
        const emailContent = await this.emailGenerator.generateEmail(profile);

        // Create tracking pixel
        const trackingPixel = `${config.tracking.domain}${config.tracking.pixelEndpoint}?id=${campaign.id}&profile=${encodeURIComponent(profile.url)}`;

        const email: PersonalizedEmail = {
          to: profile.email!,
          ...emailContent,
          trackingPixel,
        };

        // Send email
        const sent = await this.gmailSender.sendEmail(email);
        if (sent) {
          campaign.emailsSent++;
          email.sentAt = new Date();
        }

        // Rate limit: 1 email per minute
        await this.sleep(config.limits.minDelayBetweenEmails);
      } catch (error) {
        console.error(`Failed to send to ${profile.name}:`, error);
      }
    }

    console.log(`✅ Campaign complete: ${campaign.emailsSent} emails sent`);
    return campaign;
  }

  /**
   * Check campaign metrics (opens, replies)
   */
  async trackCampaign(campaign: EmailCampaign): Promise<EmailCampaign> {
    // This would query your tracking endpoint (e.g., Supabase)
    // For now, return campaign as-is
    return campaign;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// ============================================================================
// USAGE EXAMPLES
// ============================================================================

async function main() {
  const manager = new OutreachCampaignManager();

  // Example 1: Target design agency founders in Lagos
  const campaign1 = await manager.runCampaign('design agency founders in Lagos', 50);

  // Example 2: Target SaaS founders using Figma
  const campaign2 = await manager.runCampaign('SaaS founders using Figma', 50);

  // Example 3: Target marketing teams at startups
  const campaign3 = await manager.runCampaign('marketing managers at YC startups', 50);

  console.log('Campaign 1:', campaign1);
  console.log('Campaign 2:', campaign2);
  console.log('Campaign 3:', campaign3);
}

// Export for use in other scripts
export {
  LinkedInScraper,
  EmailFinder,
  EmailGenerator,
  GmailSender,
  OutreachCampaignManager,
  type LinkedInProfile,
  type EmailCampaign,
  type PersonalizedEmail,
};

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}
