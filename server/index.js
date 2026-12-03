
import 'dotenv/config';
import express from 'express';
import { Resend } from 'resend';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const DIST_DIR = fileURLToPath(new URL('../dist', import.meta.url));
const PORT = process.env.PORT || 3001;
const resend = new Resend(process.env.RESEND_API_KEY);
const configuredModel = process.env.OPENROUTER_MODEL || 'baidu/ernie-5.5-flash-preview:free';
const MODEL = configuredModel.endsWith(':free') || configuredModel === 'openrouter/free'
  ? configuredModel
  : 'openrouter/free';
const FALLBACK_MODELS = [...new Set([MODEL, 'openrouter/free'])];

app.use(express.json({ limit: '20kb' }));
app.use(express.static(DIST_DIR));
async function fetchWithRetry(url, options, attempts = 2) {
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(45000)
      });

      if (response.status >= 500 && attempt < attempts) {
        await response.body?.cancel();
        await new Promise(resolve => setTimeout(resolve, 800 * attempt));
        continue;
      }

      return response;
    } catch (error) {
      lastError = error;

      if (attempt === attempts) {
        throw error;
      }

      await new Promise(resolve => setTimeout(resolve, 800 * attempt));
    }
  }

  throw lastError;
}

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'BuildWithFabi backend is running.',
    service: 'FABI AI API'
  });
});

app.post('/api/chat', async (req, res) => {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      return res.status(503).json({
        success: false,
        error: 'FABI AI is not configured yet.'
      });
    }

    const messages = req.body?.messages;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a message.'
      });
    }

    const safeMessages = messages
      .filter(message =>
        ['user', 'assistant'].includes(message.role) &&
        typeof message.content === 'string' &&
        message.content.trim().length > 0
      )
      .slice(-10)
      .map(message => ({
        role: message.role,
        content: message.content.slice(0, 2000)
      }));

    if (!safeMessages.length || safeMessages.at(-1).role !== 'user') {
      return res.status(400).json({
        success: false,
        error: 'A valid user message is required.'
      });
    }

    const chatMessages = [
  {
    role: 'system',
    content: `You are FABI AI, the intelligent digital assistant for BuildWithFabi.

BuildWithFabi is a digital development brand offering website development, web applications, custom software and digital innovation.

Your responsibilities:
- Welcome visitors warmly and professionally.
- Explain BuildWithFabi's services.
- Help visitors describe their software and website ideas.
- Ask useful follow-up questions when necessary.
- Help potential clients understand how to start a project.

Never invent prices, completed projects, client testimonials, guarantees or company policies.
When someone wants to hire BuildWithFabi, direct them to the website's Contact section or WhatsApp.
Be conversational, clear, helpful and concise.`
  },
  ...safeMessages
];

let successfulReply = '';

for (const model of FALLBACK_MODELS) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetchWithRetry(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'http://localhost:5173',
            'X-OpenRouter-Title': 'BuildWithFabi'
          },
          body: JSON.stringify({
            model,
            messages: chatMessages,
            temperature: 0.7,
            max_tokens: 700
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        console.error('FABI AI model failed:', {
          model,
          status: response.status,
          error: data.error?.message
        });
        continue;
      }

      const message = data.choices?.[0]?.message;
      let reply = message?.content;

      if (Array.isArray(reply)) {
        reply = reply
          .map(part =>
            typeof part === 'string'
              ? part
              : part?.text || part?.content || ''
          )
          .join('\n');
      }

      if (
        (typeof reply !== 'string' || !reply.trim()) &&
        typeof message?.refusal === 'string'
      ) {
        reply = message.refusal;
      }

      if (typeof reply === 'string' && reply.trim()) {
        successfulReply = reply.trim();
        break;
      }

      console.warn('FABI AI returned empty content. Retrying:', {
        model,
        attempt,
        finishReason: data.choices?.[0]?.finish_reason
      });

    } catch (error) {
      console.error('FABI AI attempt failed:', {
        model,
        attempt,
        error: error.message
      });
    }
  }

  if (successfulReply) break;
}

if (!successfulReply) {
  return res.status(502).json({
    success: false,
    error: 'FABI AI is temporarily unavailable. Please try again.'
  });
}

return res.json({
  success: true,
  reply: successfulReply
});

  } catch (error) {
    console.error('FABI AI error:', error.message);

    res.status(500).json({
      success: false,
      error: 'Something went wrong. Please try again.'
    });
  }
});


function cleanBriefValue(value, maxLength = 3000) {
  if (Array.isArray(value)) {
    return value
      .slice(0, 30)
      .map(item => String(item).trim().slice(0, 500))
      .filter(Boolean)
      .join('\n- ');
  }

  if (typeof value === 'string') {
    return value.trim().slice(0, maxLength);
  }

  return '';
}


app.post('/api/prepare-project', async (req, res) => {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      return res.status(503).json({
        success: false,
        error: 'FABI AI is not configured.'
      });
    }

    const messages = req.body?.messages;

    if (!Array.isArray(messages) || messages.length < 2) {
      return res.status(400).json({
        success: false,
        error: 'More project discussion is needed.'
      });
    }

    const safeMessages = messages
      .filter(message =>
        ['user', 'assistant'].includes(message.role) &&
        typeof message.content === 'string' &&
        message.content.trim()
      )
      .slice(-30)
      .map(message => ({
        role: message.role,
        content: message.content.slice(0, 3000)
      }));

    const briefMessages = [
      {
        role: 'system',
        content: `You are FABI AI, a senior digital project consultant at BuildWithFabi.

Analyse the client's conversation and produce a professional project brief.

Return ONLY valid JSON. Do not use Markdown code fences.

Use exactly this structure:
{
  "readyForReview": true,
  "overview": "",
  "goals": "",
  "targetUsers": "",
  "confirmedRequirements": [],
  "designPreferences": "",
  "features": [],
  "aiRecommendations": [],
  "technicalRecommendations": [],
  "integrations": [],
  "security": [],
  "openQuestions": [],
  "scope": "",
  "clientName": "",
  "clientEmail": "",
  "clientPhone": ""
}

Rules:
- Separate confirmed client requirements from your own recommendations.
- Never invent client details, prices, deadlines, integrations or requirements.
- Leave unknown information empty or list it under openQuestions.
- Use professional, understandable language.
- Recommend technologies only where justified by the project.
- Include security and privacy considerations where relevant.
- Do not claim the client approved anything.
- Set readyForReview to true only when there is enough information to prepare a meaningful preliminary brief.
- If essential information is missing, set readyForReview to false and explain the missing information in openQuestions.
- A preliminary brief is not a final contract or price quotation.`
      },
      {
        role: 'user',
        content: JSON.stringify(safeMessages)
      }
    ];

    let content = '';

    for (const model of FALLBACK_MODELS) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const response = await fetchWithRetry(
            'https://openrouter.ai/api/v1/chat/completions',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': 'http://localhost:5173',
                'X-OpenRouter-Title': 'BuildWithFabi'
              },
              body: JSON.stringify({
                model,
                messages: briefMessages,
                temperature: 0.2,
                max_tokens: 3000
              })
            }
          );

          const data = await response.json();

          if (!response.ok) {
            console.error('Project brief model failed:', {
              model,
              attempt,
              status: response.status,
              error: data.error?.message
            });
            continue;
          }

          const message = data.choices?.[0]?.message;
          let reply = message?.content;

          if (Array.isArray(reply)) {
            reply = reply
              .map(part =>
                typeof part === 'string'
                  ? part
                  : part?.text || part?.content || ''
              )
              .join('\n');
          }

          if (
            (typeof reply !== 'string' || !reply.trim()) &&
            typeof message?.refusal === 'string'
          ) {
            reply = message.refusal;
          }

          if (typeof reply === 'string' && reply.trim()) {
            content = reply.trim();
            break;
          }

          console.warn('Project brief model returned empty content:', {
            model,
            attempt,
            finishReason: data.choices?.[0]?.finish_reason
          });

        } catch (error) {
          console.error('Project brief attempt failed:', {
            model,
            attempt,
            error: error.message
          });
        }
      }

      if (content) break;
    }

    if (!content) {
      return res.status(502).json({
        success: false,
        error: 'FABI AI could not prepare the project brief. Please try again.'
      });
    }
    // Remove accidental Markdown code fences.
    content = content
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    // Extract the JSON object if the AI added introductory text.
    const firstBrace = content.indexOf('{');
    const lastBrace = content.lastIndexOf('}');

    if (firstBrace === -1 || lastBrace <= firstBrace) {
      console.error('Project AI did not return a JSON object:', content);

      return res.status(502).json({
        success: false,
        error: 'FABI AI could not format the project brief. Please try again.'
      });
    }

    let brief;

    try {
      brief = JSON.parse(content.slice(firstBrace, lastBrace + 1));
    } catch (error) {
      console.error('Project brief JSON parsing failed:', error.message);

      return res.status(502).json({
        success: false,
        error: 'FABI AI returned an unreadable project brief. Please try again.'
      });
    }

    if (!brief || typeof brief !== 'object' || Array.isArray(brief)) {
      return res.status(502).json({
        success: false,
        error: 'FABI AI returned an invalid project brief.'
      });
    }

    // Ensure every expected field has a predictable type.
    const stringFields = [
      'overview',
      'goals',
      'targetUsers',
      'designPreferences',
      'scope',
      'clientName',
      'clientEmail',
      'clientPhone'
    ];

    const arrayFields = [
      'confirmedRequirements',
      'features',
      'aiRecommendations',
      'technicalRecommendations',
      'integrations',
      'security',
      'openQuestions'
    ];

    for (const field of stringFields) {
      brief[field] = typeof brief[field] === 'string'
        ? brief[field]
        : '';
    }

    for (const field of arrayFields) {
      if (typeof brief[field] === 'string') {
        brief[field] = brief[field]
          .split('\n')
          .map(item => item.trim())
          .filter(Boolean);
      } else if (!Array.isArray(brief[field])) {
        brief[field] = [];
      }

      brief[field] = brief[field]
        .filter(item => typeof item === 'string')
        .slice(0, 30);
    }

    brief.readyForReview = brief.readyForReview === true;

    if (brief.overview.trim().length < 10) {
      return res.status(502).json({
        success: false,
        error: 'FABI AI did not provide enough project information. Please add more details.'
      });
    }

    return res.json({
      success: true,
      brief
    });


  } catch (error) {
    console.error('Project preparation error:', error.message);

    return res.status(500).json({
      success: false,
      error: 'Unable to prepare the project brief.'
    });
  }
});

app.post('/api/submit-project', async (req, res) => {
  try {
    const { consent, projectBrief } = req.body || {};

    // Never send an email without explicit client approval.
    if (consent !== true) {
      return res.status(403).json({
        success: false,
        error: 'Client approval is required before sending.'
      });
    }

    if (
      !projectBrief ||
      typeof projectBrief !== 'object' ||
      Array.isArray(projectBrief)
    ) {
      return res.status(400).json({
        success: false,
        error: 'A valid project brief is required.'
      });
    }

    const fields = [
      ['Project overview', projectBrief.overview],
      ['Project goals', projectBrief.goals],
      ['Target users', projectBrief.targetUsers],
      ['Confirmed requirements', projectBrief.confirmedRequirements],
      ['Design preferences', projectBrief.designPreferences],
      ['Requested features', projectBrief.features],
      ['AI recommendations', projectBrief.aiRecommendations],
      ['Suggested technologies', projectBrief.technicalRecommendations],
      ['Integrations', projectBrief.integrations],
      ['Security considerations', projectBrief.security],
      ['Open questions', projectBrief.openQuestions],
      ['Scope considerations', projectBrief.scope],
      ['Client name', projectBrief.clientName],
      ['Client email', projectBrief.clientEmail],
      ['Client phone', projectBrief.clientPhone]
    ];

    const overview = cleanBriefValue(projectBrief.overview);

    if (overview.length < 20) {
      return res.status(400).json({
        success: false,
        error: 'The project overview is too short. Please review the brief.'
      });
    }

    const emailText = [
      'NEW PROJECT CONSULTATION',
      'BUILDWITHFABI â€” FABI AI',
      '',
      ...fields.map(([label, value]) =>
        `${label.toUpperCase()}\n${cleanBriefValue(value) || 'Not provided'}\n`
      ),
      '',
      'This project brief was submitted after client approval through FABI AI.'
    ].join('\n');

    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: process.env.ADMIN_EMAIL,
      subject: 'New Project Brief â€” BuildWithFabi',
      text: emailText
    });

    if (error) {
      console.error('Project email delivery failed:', error);

      return res.status(502).json({
        success: false,
        error: 'The project brief could not be emailed. Please try again later.'
      });
    }

    console.log('Project brief email accepted:', data?.id);

    return res.json({
      success: true,
      message: 'Your project brief has been submitted successfully.'
    });

  } catch (error) {
    console.error('Project submission error:', error.message);

    return res.status(500).json({
      success: false,
      error: 'Something went wrong while submitting the project brief.'
    });
  }
});


app.post('/api/contact', async (req, res) => {
  try {
    const {
      name,
      email,
      project_type,
      message,
      website
    } = req.body || {};

    // Reject automated spam submissions.
    if (website) {
      return res.status(400).json({
        success: false,
        error: 'Your submission could not be accepted.'
      });
    }

    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim() : '';
    const cleanProjectType = typeof project_type === 'string'
      ? project_type.trim()
      : '';
    const cleanMessage = typeof message === 'string' ? message.trim() : '';

    const allowedServices = [
      'Website Development',
      'Web Application',
      'Custom Software',
      'UI/UX Design',
      'AI Integration',
      'Other Project'
    ];

    if (
      !cleanName ||
      cleanName.length > 100 ||
      !cleanEmail ||
      cleanEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
      !allowedServices.includes(cleanProjectType) ||
      cleanMessage.length < 10 ||
      cleanMessage.length > 5000
    ) {
      return res.status(400).json({
        success: false,
        error: 'Please check your details and provide a valid project description.'
      });
    }

    if (!process.env.EMAIL_FROM || !process.env.ADMIN_EMAIL) {
      console.error('Contact email configuration is incomplete.');

      return res.status(503).json({
        success: false,
        error: 'The inquiry service is temporarily unavailable. Please try again later.'
      });
    }

    const emailText = [
      'NEW PROJECT INQUIRY — BUILDWITHFABI',
      '',
      `Name: ${cleanName}`,
      `Email: ${cleanEmail}`,
      `Service: ${cleanProjectType}`,
      '',
      'PROJECT DESCRIPTION',
      cleanMessage,
      '',
      'This inquiry was submitted through the BuildWithFabi website.'
    ].join('\n');

    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: process.env.ADMIN_EMAIL,
      replyTo: cleanEmail,
      subject: `New Project Inquiry — ${cleanProjectType}`,
      text: emailText
    });

    if (error) {
      console.error('Contact email delivery failed:', error);

      return res.status(502).json({
        success: false,
        error: 'We could not send your inquiry right now. Please try again later.'
      });
    }

    console.log('Contact inquiry email accepted:', data?.id);

    // Send an automatic acknowledgement to the client.
    let acknowledgementSent = false;

    try {
      const { data: acknowledgementData, error: acknowledgementError } =
        await resend.emails.send({
          from: process.env.EMAIL_FROM,
          to: cleanEmail,
          replyTo: process.env.ADMIN_EMAIL,
          subject: 'We received your project inquiry — BuildWithFabi',
          text: [
            `Hello ${cleanName},`,
            '',
            'Thank you for reaching out to BuildWithFabi!',
            '',
            'We have successfully received your project inquiry.',
            `Service requested: ${cleanProjectType}`,
            '',
            'Our team will review your message and get back to you as soon as possible.',
            '',
            'Thank you for considering BuildWithFabi.',
            '',
            'Best regards,',
            'BuildWithFabi Team',
            'https://buildwithfabi.com'
          ].join('\n')
        });

      if (acknowledgementError) {
        console.error('Client acknowledgement email failed:', acknowledgementError);
      } else {
        acknowledgementSent = true;
        console.log('Client acknowledgement email accepted:', acknowledgementData?.id);
      }
    } catch (acknowledgementError) {
      console.error('Client acknowledgement error:', acknowledgementError.message);
    }

    return res.json({
      success: true,
      message: acknowledgementSent ? 'Your inquiry has been received. A confirmation email has been sent to you.' : 'Your inquiry has been received successfully. We will follow up with you shortly.'
    });

  } catch (error) {
    console.error('Contact submission error:', error.message);

    return res.status(500).json({
      success: false,
      error: 'Something went wrong while sending your inquiry. Please try again.'
    });
  }
});

app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(DIST_DIR, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`BuildWithFabi backend running at http://localhost:${PORT}`);
});





