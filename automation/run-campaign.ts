#!/usr/bin/env tsx

/**
 * CLI tool to run outreach campaigns
 *
 * Usage:
 *   npm run outreach "design agency founders in Lagos" 50
 *   npm run outreach "SaaS founders using Figma" 100
 *   npm run outreach --list-campaigns
 *   npm run outreach --track campaign_1234567890
 */

import { OutreachCampaignManager } from './outreach-engine';
import { supabase } from '../src/lib/supabase';

// ============================================================================
// CLI COMMANDS
// ============================================================================

async function runCampaign(targetAudience: string, maxEmails: number) {
  console.log('🚀 Starting outreach campaign...');
  console.log(`Target: ${targetAudience}`);
  console.log(`Max emails: ${maxEmails}`);
  console.log('');

  const manager = new OutreachCampaignManager();
  const campaign = await manager.runCampaign(targetAudience, maxEmails);

  // Save campaign to Supabase
  await supabase.from('email_campaigns').insert({
    id: campaign.id,
    target_audience: campaign.targetAudience,
    emails_sent: campaign.emailsSent,
    created_at: campaign.createdAt.toISOString(),
    profiles: campaign.profiles.map((p) => ({
      url: p.url,
      name: p.name,
      title: p.title,
      company: p.company,
      email: p.email,
    })),
  });

  console.log('');
  console.log('✅ Campaign saved to database');
  console.log(`Campaign ID: ${campaign.id}`);
  console.log(`Emails sent: ${campaign.emailsSent}`);
  console.log('');
  console.log('Track opens/replies with:');
  console.log(`  npm run outreach --track ${campaign.id}`);
}

async function listCampaigns() {
  const { data: campaigns } = await supabase
    .from('email_campaigns')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);

  if (!campaigns || campaigns.length === 0) {
    console.log('No campaigns found');
    return;
  }

  console.log('Recent campaigns:\n');
  campaigns.forEach((c) => {
    console.log(`${c.id}`);
    console.log(`  Target: ${c.target_audience}`);
    console.log(`  Sent: ${c.emails_sent} emails`);
    console.log(`  Created: ${new Date(c.created_at).toLocaleDateString()}`);
    console.log('');
  });
}

async function trackCampaign(campaignId: string) {
  // Get campaign data
  const { data: campaign } = await supabase.from('email_campaigns').select('*').eq('id', campaignId).single();

  if (!campaign) {
    console.error(`Campaign not found: ${campaignId}`);
    return;
  }

  // Get tracking data
  const { data: tracking } = await supabase.from('email_tracking').select('*').eq('campaign_id', campaignId);

  const opensCount = tracking?.length || 0;
  const uniqueOpens = new Set(tracking?.map((t) => t.profile_url)).size;

  console.log(`📊 Campaign: ${campaign.target_audience}`);
  console.log('');
  console.log(`Emails sent: ${campaign.emails_sent}`);
  console.log(`Total opens: ${opensCount}`);
  console.log(`Unique opens: ${uniqueOpens}`);
  console.log(`Open rate: ${((uniqueOpens / campaign.emails_sent) * 100).toFixed(1)}%`);
  console.log('');

  // Check for replies in Gmail
  const manager = new OutreachCampaignManager();
  const sentEmails = campaign.profiles
    .filter((p: any) => p.email)
    .map((p: any) => ({
      to: p.email,
      profileUrl: p.url,
    })) as any[];

  const { GmailSender } = await import('./outreach-engine');
  const gmail = new GmailSender();
  const replies = await gmail.checkReplies(sentEmails);

  console.log(`Replies: ${replies.length}`);
  console.log(`Reply rate: ${((replies.length / campaign.emails_sent) * 100).toFixed(1)}%`);
  console.log('');

  if (replies.length > 0) {
    console.log('Recent replies:');
    replies.forEach((r) => {
      console.log(`  - ${r.to} (${r.repliedAt?.toLocaleString()})`);
    });
  }
}

// ============================================================================
// PREDEFINED CAMPAIGNS (Quick Templates)
// ============================================================================

const TEMPLATES = {
  'agency-lagos': {
    audience: 'design agency founders in Lagos Nigeria',
    maxEmails: 50,
  },
  'saas-figma': {
    audience: 'SaaS founders using Figma',
    maxEmails: 100,
  },
  'marketing-startups': {
    audience: 'marketing managers at YC startups',
    maxEmails: 100,
  },
  'freelance-designers': {
    audience: 'freelance graphic designers on Upwork',
    maxEmails: 200,
  },
  'ecommerce-shopify': {
    audience: 'ecommerce brand owners using Shopify',
    maxEmails: 150,
  },
  'social-media-managers': {
    audience: 'social media managers at tech companies',
    maxEmails: 100,
  },
};

async function runTemplate(templateName: string) {
  const template = TEMPLATES[templateName as keyof typeof TEMPLATES];
  if (!template) {
    console.error(`Template not found: ${templateName}`);
    console.log('Available templates:', Object.keys(TEMPLATES).join(', '));
    return;
  }

  await runCampaign(template.audience, template.maxEmails);
}

// ============================================================================
// MAIN CLI
// ============================================================================

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log('Kreathief Outreach Engine');
    console.log('');
    console.log('Usage:');
    console.log('  npm run outreach "target audience" [max_emails]');
    console.log('  npm run outreach --template agency-lagos');
    console.log('  npm run outreach --list-campaigns');
    console.log('  npm run outreach --track <campaign_id>');
    console.log('');
    console.log('Templates:');
    Object.entries(TEMPLATES).forEach(([key, val]) => {
      console.log(`  ${key}: ${val.audience} (${val.maxEmails} emails)`);
    });
    return;
  }

  const command = args[0];

  if (command === '--list-campaigns' || command === '--list') {
    await listCampaigns();
  } else if (command === '--track') {
    const campaignId = args[1];
    if (!campaignId) {
      console.error('Missing campaign ID');
      return;
    }
    await trackCampaign(campaignId);
  } else if (command === '--template' || command === '-t') {
    const templateName = args[1];
    if (!templateName) {
      console.error('Missing template name');
      return;
    }
    await runTemplate(templateName);
  } else {
    // Run custom campaign
    const targetAudience = command;
    const maxEmails = parseInt(args[1]) || 50;
    await runCampaign(targetAudience, maxEmails);
  }
}

main().catch(console.error);
