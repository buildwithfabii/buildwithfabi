
import './style.css';

import './premium-ui.css';
const root = document.documentElement;
const themeToggle = document.querySelector('#themeToggle');
const themeIcon = document.querySelector('#themeIcon');
const menuToggle = document.querySelector('#menuToggle');
const navigation = document.querySelector('#navigation');

function setTheme(theme) {
  root.dataset.theme = theme;
  themeIcon.textContent = theme === 'dark' ? '☀' : '☾';
  themeToggle.setAttribute(
    'aria-label',
    `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`
  );

  try {
    localStorage.setItem('buildwithfabi-theme', theme);
  } catch {}
}

let savedTheme = 'dark';

try {
  savedTheme = localStorage.getItem('buildwithfabi-theme') || 'dark';
} catch {}

setTheme(savedTheme);

themeToggle.addEventListener('click', () => {
  setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
});

menuToggle.addEventListener('click', () => {
  navigation.classList.toggle('open');
  menuToggle.textContent = navigation.classList.contains('open') ? '×' : '☰';
});

navigation.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => {
    navigation.classList.remove('open');
    menuToggle.textContent = '☰';
  });
});

document.querySelector('#year').textContent = new Date().getFullYear();

const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach(element => {
  revealObserver.observe(element);
});


// FABI AI chatbot
const aiLauncher = document.querySelector('#aiLauncher');
const aiPanel = document.querySelector('#aiPanel');
const aiClose = document.querySelector('#aiClose');
const aiMessages = document.querySelector('#aiMessages');
const aiForm = document.querySelector('#aiForm');
const aiInput = document.querySelector('#aiInput');

const conversationHistory = [];
const submitButton = aiForm.querySelector('button[type="submit"]');

let isSending = false;

// Open and close the assistant
function openAssistant() {
  aiPanel.hidden = false;
  aiLauncher.classList.add('is-open');
  aiInput.focus();
}

function closeAssistant() {
  if (typeof endVoiceMode === 'function' && isVoiceModeActive) {
    endVoiceMode();
  }

  aiPanel.hidden = true;
  aiLauncher.classList.remove('is-open');
}

aiLauncher.addEventListener('click', () => {
  aiPanel.hidden ? openAssistant() : closeAssistant();
});

aiClose.addEventListener('click', closeAssistant);

// Add a message safely to the conversation
function addMessage(message, type) {
  const bubble = document.createElement('div');

  bubble.className = `ai-message ${type}`;

  if (message) {
    bubble.textContent = message;
  }

  aiMessages.appendChild(bubble);
  aiMessages.scrollTop = aiMessages.scrollHeight;

  return bubble;
}

// Format inline bold text and code without using unsafe HTML
function appendFormattedText(container, text) {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    container.appendChild(
      document.createTextNode(text.slice(lastIndex, match.index))
    );

    const token = match[0];
    const element = document.createElement(
      token.startsWith('**') ? 'strong' : 'code'
    );

    element.textContent = token.startsWith('**')
      ? token.slice(2, -2)
      : token.slice(1, -1);

    container.appendChild(element);
    lastIndex = pattern.lastIndex;
  }

  container.appendChild(
    document.createTextNode(text.slice(lastIndex))
  );
}

// FABI AI voice conversation controls
const aiVoiceModeButton = document.querySelector('#aiVoiceModeButton');
const aiVoiceExperience = document.querySelector('#aiVoiceExperience');
const aiVoiceScene = document.querySelector('#aiVoiceScene');
const aiVoiceStatus = document.querySelector('#aiVoiceStatus');
const aiVoiceCaptions = document.querySelector('#aiVoiceCaptions');
const aiVoiceEndButton = document.querySelector('#aiVoiceEndButton');

let aiSpeechEnabled = false;
let currentSpeech = null;
let isVoiceModeActive = false;
let voiceModeRecognition = null;
let isVoiceModeListening = false;
let voiceModeTranscript = '';

function setVoiceModeState(state, status) {
  if (aiVoiceScene) {
    aiVoiceScene.dataset.state = state;
  }

  if (aiVoiceStatus) {
    aiVoiceStatus.textContent = status;
  }
}

function stopFabiSpeech() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }

  currentSpeech = null;
}

function speakFabiResponse(message) {
  if (!aiSpeechEnabled || !('speechSynthesis' in window)) return;

  stopFabiSpeech();

  const cleanText = String(message || '')
    .replace(/```[\s\S]*?```/g, 'Code block omitted.')
    .replace(/[#*_`]/g, '')
    .replace(/https?:\/\/\S+/g, 'link')
    .trim();

  if (!cleanText) return;

  currentSpeech = new SpeechSynthesisUtterance(cleanText);
  currentSpeech.lang = 'en-NG';
  currentSpeech.rate = 1;
  currentSpeech.pitch = 1;

  const voices = window.speechSynthesis.getVoices();

  const englishVoice = voices.find(voice =>
    voice.lang.toLowerCase() === 'en-ng'
  ) || voices.find(voice =>
    voice.lang.toLowerCase().startsWith('en')
  );

  if (englishVoice) {
    currentSpeech.voice = englishVoice;
  }

  currentSpeech.onstart = () => {
    if (isVoiceModeActive) {
      setVoiceModeState('speaking', 'FABI is speaking');
    }
  };

  currentSpeech.onend = () => {
    currentSpeech = null;

    if (isVoiceModeActive) {
      setVoiceModeState('listening', 'Listening to you...');
      setTimeout(startVoiceModeListening, 400);
    }
  };

  currentSpeech.onerror = () => {
    currentSpeech = null;

    if (isVoiceModeActive) {
      setVoiceModeState('listening', 'Ready to listen');
      setTimeout(startVoiceModeListening, 700);
    }
  };

  window.speechSynthesis.speak(currentSpeech);
}
// Display AI responses with headings, paragraphs and lists
function renderAssistantMessage(bubble, message, shouldSpeak = true) {
  bubble.replaceChildren();
  bubble.classList.remove('is-typing');

  const lines = String(message || '').replace(/\r/g, '').split('\n');

  let paragraphLines = [];
  let currentList = null;

  function flushParagraph() {
    if (!paragraphLines.length) return;

    const paragraph = document.createElement('p');
    appendFormattedText(paragraph, paragraphLines.join(' '));
    bubble.appendChild(paragraph);

    paragraphLines = [];
  }

  function closeList() {
    currentList = null;
  }

  lines.forEach(line => {
    const trimmed = line.trim();

    if (!trimmed) {
      flushParagraph();
      closeList();
      return;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);

    if (headingMatch) {
      flushParagraph();
      closeList();

      const heading = document.createElement(
        `h${Math.min(headingMatch[1].length + 1, 4)}`
      );

      appendFormattedText(heading, headingMatch[2]);
      bubble.appendChild(heading);
      return;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    const numberMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);

    if (bulletMatch || numberMatch) {
      flushParagraph();

      const listType = bulletMatch ? 'ul' : 'ol';

      if (!currentList || currentList.tagName.toLowerCase() !== listType) {
        closeList();
        currentList = document.createElement(listType);
        bubble.appendChild(currentList);
      }

      const item = document.createElement('li');

      appendFormattedText(
        item,
        bulletMatch ? bulletMatch[1] : numberMatch[1]
      );

      currentList.appendChild(item);
      return;
    }

    closeList();
    paragraphLines.push(trimmed);
  });

  flushParagraph();

  aiMessages.scrollTop = aiMessages.scrollHeight;
  if (shouldSpeak) speakFabiResponse(message);
}

// Reveal the response progressively, while preserving formatting
async function animateAssistantMessage(bubble, message, shouldSpeak = true) {
  const chunks = String(message || '').match(/\*\*[^*]+\*\*|`[^`]+`|[^\s]+\s*/g) || [];

  let displayedText = '';

  bubble.classList.add('is-writing');

  for (const chunk of chunks) {
    displayedText += chunk;

    renderAssistantMessage(bubble, displayedText, false);

    bubble.classList.add('is-writing');

    await new Promise(resolve => setTimeout(resolve, 28));
  }

  renderAssistantMessage(bubble, message, shouldSpeak);
  bubble.classList.remove('is-writing');
}
// Automatically expand the message box as the visitor types
function resizeAiInput() {
  aiInput.style.height = 'auto';

  aiInput.style.height =
    `${Math.min(aiInput.scrollHeight, 150)}px`;
}

aiInput.addEventListener('input', resizeAiInput);

// Create a polished animated typing indicator
function showTypingIndicator() {
  const bubble = addMessage('', 'assistant');
  bubble.classList.add('is-typing');

  const label = document.createElement('span');
  label.className = 'typing-label';
  label.textContent = 'FABI AI is thinking';

  const dots = document.createElement('span');
  dots.className = 'typing-dots';
  dots.setAttribute('aria-hidden', 'true');

  for (let i = 0; i < 3; i++) {
    const dot = document.createElement('span');
    dots.appendChild(dot);
  }

  bubble.append(label, dots);

  return bubble;
}

// Send a message to FABI AI
async function sendQuestion(question, options = {}) {
  const cleanQuestion = String(question || '').trim();
  const voiceMode = options.voiceMode === true;

  if (!cleanQuestion || isSending) return;

  isSending = true;

  if (voiceMode && aiVoiceCaptions) {
    aiVoiceCaptions.textContent = cleanQuestion;
    setVoiceModeState('thinking', 'FABI is thinking...');
  }

  addMessage(cleanQuestion, 'user');

  if (!voiceMode) {
    aiInput.value = '';
    resizeAiInput();
  }

  const typingMessage = showTypingIndicator();

  if (submitButton) submitButton.disabled = true;

  try {
    conversationHistory.push({
      role: 'user',
      content: cleanQuestion
    });

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages: conversationHistory.slice(-10)
      })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.error || 'FABI AI could not respond. Please try again.'
      );
    }

    if (voiceMode) {
      if (aiVoiceCaptions) {
        aiVoiceCaptions.textContent = data.reply;
      }

      setVoiceModeState('thinking', 'Preparing your answer...');

      const writingAnimation = animateAssistantMessage(
        typingMessage,
        data.reply,
        false
      );

      speakFabiResponse(data.reply);

      await writingAnimation;
    } else {
      await animateAssistantMessage(typingMessage, data.reply);
    }

    conversationHistory.push({
      role: 'assistant',
      content: data.reply
    });

  } catch (error) {
    typingMessage.classList.remove('is-typing');
    typingMessage.textContent =
      error.message || 'Something went wrong. Please try again.';

    if (voiceMode && aiVoiceCaptions) {
      aiVoiceCaptions.textContent = error.message || 'I encountered a problem. Please try again.';
      setVoiceModeState('idle', 'Something went wrong');
    }

    console.error('FABI AI connection error:', error);

  } finally {
    isSending = false;

    if (submitButton) submitButton.disabled = false;

    if (!voiceMode) {
      aiInput.focus();
    }

    aiMessages.scrollTop = aiMessages.scrollHeight;
  }
}
// Enter sends; Shift + Enter creates a new line
aiInput.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    aiForm.requestSubmit();
  }
});

aiForm.addEventListener('submit', event => {
  event.preventDefault();
  sendQuestion(aiInput.value);
});

document.querySelectorAll('.ai-suggestions button').forEach(button => {
  button.addEventListener('click', () => {
    sendQuestion(button.dataset.question);
  });
});


// FABI AI voice input and voice conversation
const aiVoiceButton = document.querySelector('#aiVoiceButton');
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

let voiceRecognition = null;
let isVoiceRecording = false;
let voiceBaseText = '';
let voiceTranscript = '';

let voiceModeHadError = false;

function startVoiceModeListening() {
  if (
    !isVoiceModeActive ||
    isSending ||
    isVoiceModeListening ||
    !voiceModeRecognition
  ) {
    return;
  }

  if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
    return;
  }

  voiceModeTranscript = '';
  voiceModeHadError = false;

  try {
    voiceModeRecognition.start();
  } catch (error) {
    if (error.name !== 'InvalidStateError') {
      console.error('Could not start FABI voice conversation:', error);
      setVoiceModeState('idle', 'Microphone could not start');
      if (aiVoiceCaptions) {
        aiVoiceCaptions.textContent = 'Please check your microphone permission and try again.';
      }
    }
  }
}

function endVoiceMode() {
  isVoiceModeActive = false;
  aiSpeechEnabled = false;
  isVoiceModeListening = false;

  if (voiceModeRecognition) {
    try {
      voiceModeRecognition.stop();
    } catch (error) {
      // Recognition may already be stopped.
    }
  }

  stopFabiSpeech();

  if (aiVoiceExperience) {
    aiVoiceExperience.hidden = true;
  }

  if (aiPanel) {
    aiPanel.classList.remove('voice-mode-active');
  }

  if (aiVoiceModeButton) {
    aiVoiceModeButton.classList.remove('is-active');
    aiVoiceModeButton.setAttribute('aria-label', 'Start voice conversation');
  }

  setVoiceModeState('idle', 'Ready when you are');
}

function startVoiceMode() {
  if (!SpeechRecognition) {
    setVoiceModeState('idle', 'Voice conversations unavailable');
    if (aiVoiceCaptions) {
      aiVoiceCaptions.textContent =
        'Your browser does not support voice conversations. Please try Chrome.';
    }
    return;
  }

  if (!('speechSynthesis' in window)) {
    setVoiceModeState('idle', 'Voice playback unavailable');
    if (aiVoiceCaptions) {
      aiVoiceCaptions.textContent =
        'Your browser does not support spoken responses.';
    }
    return;
  }

  if (!voiceModeRecognition) {
    voiceModeRecognition = new SpeechRecognition();

    voiceModeRecognition.continuous = false;
    voiceModeRecognition.interimResults = true;
    voiceModeRecognition.lang = 'en-NG';

    voiceModeRecognition.onstart = () => {
      isVoiceModeListening = true;
      setVoiceModeState('listening', 'Listening to you...');

      if (aiVoiceCaptions) {
        aiVoiceCaptions.textContent = 'Go ahead. I am listening.';
      }
    };

    voiceModeRecognition.onresult = event => {
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const spokenText = event.results[i][0].transcript;

        if (event.results[i].isFinal) {
          voiceModeTranscript += spokenText + ' ';
        } else {
          interimTranscript += spokenText;
        }
      }

      const liveTranscript = [
        voiceModeTranscript,
        interimTranscript
      ].filter(Boolean).join(' ').trim();

      if (liveTranscript && aiVoiceCaptions) {
        aiVoiceCaptions.textContent = liveTranscript;
      }
    };

    voiceModeRecognition.onerror = event => {
      console.error('FABI voice conversation error:', event.error);

      if (
        event.error === 'not-allowed' ||
        event.error === 'service-not-allowed' ||
        event.error === 'audio-capture'
      ) {
        voiceModeHadError = true;
        setVoiceModeState('idle', 'Microphone unavailable');

        if (aiVoiceCaptions) {
          aiVoiceCaptions.textContent =
            'Please allow microphone access in your browser settings, then try again.';
        }
      }
    };

    voiceModeRecognition.onend = () => {
      isVoiceModeListening = false;

      const spokenQuestion = voiceModeTranscript.trim();

      if (!isVoiceModeActive || voiceModeHadError) {
        return;
      }

      if (spokenQuestion && !isSending) {
        sendQuestion(spokenQuestion, { voiceMode: true });
        return;
      }

      if (!isSending) {
        setVoiceModeState('listening', 'Listening to you...');
        setTimeout(startVoiceModeListening, 500);
      }
    };
  }

  isVoiceModeActive = true;
  aiSpeechEnabled = true;

  if (aiVoiceExperience) {
    aiVoiceExperience.hidden = false;
  }

  if (aiPanel) {
    aiPanel.classList.add('voice-mode-active');
  }

  if (aiVoiceModeButton) {
    aiVoiceModeButton.classList.add('is-active');
    aiVoiceModeButton.setAttribute('aria-label', 'Voice conversation active');
  }

  setVoiceModeState('listening', 'Starting voice conversation...');

  if (aiVoiceCaptions) {
    aiVoiceCaptions.textContent =
      'Hello! I am FABI. What would you like to talk about?';
  }

  startVoiceModeListening();
}

// Start and end voice conversations
if (aiVoiceModeButton) {
  aiVoiceModeButton.addEventListener('click', () => {
    if (isVoiceModeActive) {
      endVoiceMode();
    } else {
      startVoiceMode();
    }
  });
}

if (aiVoiceEndButton) {
  aiVoiceEndButton.addEventListener('click', endVoiceMode);
}

// Existing microphone: voice dictation into the text composer
if (aiVoiceButton) {
  if (SpeechRecognition) {
    voiceRecognition = new SpeechRecognition();

    voiceRecognition.continuous = true;
    voiceRecognition.interimResults = true;
    voiceRecognition.lang = 'en-NG';

    voiceRecognition.onstart = () => {
      isVoiceRecording = true;
      voiceBaseText = aiInput.value.trim();
      voiceTranscript = '';

      aiVoiceButton.classList.add('is-recording');
      aiVoiceButton.setAttribute('aria-label', 'Stop voice input');
      aiVoiceButton.title = 'Listening... Click to stop';
      aiInput.placeholder = 'Listening to your voice...';
    };

    voiceRecognition.onresult = event => {
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const spokenText = event.results[i][0].transcript;

        if (event.results[i].isFinal) {
          voiceTranscript += spokenText + ' ';
        } else {
          interimTranscript += spokenText;
        }
      }

      aiInput.value = [voiceBaseText, voiceTranscript, interimTranscript]
        .filter(Boolean)
        .join(' ')
        .trim();

      resizeAiInput();
      aiMessages.scrollTop = aiMessages.scrollHeight;
    };

    voiceRecognition.onerror = event => {
      console.error('FABI AI voice error:', event.error);

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        aiInput.placeholder = 'Microphone permission denied. Check browser settings.';
      } else if (event.error === 'no-speech') {
        aiInput.placeholder = 'No speech detected. Try again.';
      } else {
        aiInput.placeholder = 'Voice input encountered an error. Try again.';
      }
    };

    voiceRecognition.onend = () => {
      isVoiceRecording = false;

      aiVoiceButton.classList.remove('is-recording');
      aiVoiceButton.setAttribute('aria-label', 'Start voice input');
      aiVoiceButton.title = 'Speak to FABI AI';
      aiInput.placeholder = 'Ask FABI AI anything...';

      resizeAiInput();

      if (!isVoiceModeActive) {
        aiInput.focus();
      }
    };

    aiVoiceButton.addEventListener('click', () => {
      if (isVoiceRecording) {
        voiceRecognition.stop();
        return;
      }

      if (isSending || isVoiceModeActive) return;

      try {
        voiceRecognition.start();
      } catch (error) {
        console.error('Could not start voice recognition:', error);
      }
    });

  } else {
    aiVoiceButton.disabled = true;
    aiVoiceButton.title = 'Voice input is not supported in this browser';
    aiVoiceButton.setAttribute('aria-label', 'Voice input not supported');
  }
}

// FABI AI project consultation and approval workflow

const prepareProjectButton = document.querySelector('#prepareProjectButton');
const projectReview = document.querySelector('#projectReview');
const projectBriefContent = document.querySelector('#projectBriefContent');
const approveProjectButton = document.querySelector('#approveProjectButton');
const editProjectButton = document.querySelector('#editProjectButton');
const projectStatus = document.querySelector('#projectStatus');

const briefFields = [
  ['overview', 'Project overview'],
  ['goals', 'Project goals'],
  ['targetUsers', 'Target users'],
  ['confirmedRequirements', 'Client-confirmed requirements'],
  ['designPreferences', 'Design preferences'],
  ['features', 'Requested features'],
  ['aiRecommendations', 'FABI AI recommendations'],
  ['technicalRecommendations', 'Suggested technologies'],
  ['integrations', 'Integrations'],
  ['security', 'Security considerations'],
  ['openQuestions', 'Outstanding questions'],
  ['scope', 'Project scope'],
  ['clientName', 'Client name'],
  ['clientEmail', 'Client email'],
  ['clientPhone', 'Client phone']
];

let currentProjectBrief = null;
let isSubmittingProject = false;

function showProjectStatus(message, type = 'info') {
  projectStatus.textContent = message;
  projectStatus.dataset.state = type;
  projectStatus.hidden = false;
}

function renderProjectBrief(brief) {
  projectBriefContent.replaceChildren();

  briefFields.forEach(([key, labelText]) => {
    const label = document.createElement('label');
    label.className = 'ai-brief-field';
    label.textContent = labelText;

    const textarea = document.createElement('textarea');
    textarea.dataset.briefField = key;
    textarea.rows = ['overview', 'goals', 'scope'].includes(key) ? 3 : 2;

    const value = brief[key];

    textarea.value = Array.isArray(value)
      ? value.join('\n')
      : typeof value === 'string'
        ? value
        : '';

    label.appendChild(textarea);
    projectBriefContent.appendChild(label);
  });

  approveProjectButton.hidden = false;
  projectReview.hidden = false;

  if (brief.readyForReview === true) {
    showProjectStatus(
      'Your preliminary project brief is ready. Review the details and make any corrections before submitting.',
      'success'
    );
  } else {
    showProjectStatus(
      'Your project brief needs more information. Review the outstanding questions and continue discussing your project with FABI AI before submitting.',
      'warning'
    );
  }
}

function collectProjectBrief() {
  const brief = {};

  projectBriefContent.querySelectorAll('[data-brief-field]').forEach(field => {
    const key = field.dataset.briefField;

    if ([
      'confirmedRequirements',
      'features',
      'aiRecommendations',
      'technicalRecommendations',
      'integrations',
      'security',
      'openQuestions'
    ].includes(key)) {
      brief[key] = field.value
        .split('\n')
        .map(item => item.trim())
        .filter(Boolean);
    } else {
      brief[key] = field.value.trim();
    }
  });

  return brief;
}

async function readProjectResponse(response) {
  const text = await response.text();

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      'The server returned an unexpected response. Please try again.'
    );
  }
}

// Prepare project brief
prepareProjectButton.addEventListener('click', async () => {
  if (isSending) {
    projectReview.hidden = false;
    showProjectStatus(
      'Please wait for the current FABI AI conversation to finish.',
      'warning'
    );
    return;
  }

  if (conversationHistory.filter(message => message.role === 'user').length < 2) {
    projectReview.hidden = false;
    showProjectStatus(
      'Please discuss your project with FABI AI a little more before preparing your brief.',
      'warning'
    );
    projectReview.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  prepareProjectButton.disabled = true;
  prepareProjectButton.textContent = 'Preparing your brief...';

  projectReview.hidden = false;
  projectBriefContent.replaceChildren();

  showProjectStatus(
    'FABI AI is analysing your conversation and preparing your project brief...',
    'info'
  );

  try {
    const response = await fetch('/api/prepare-project', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages: conversationHistory.slice(-30)
      })
    });

    const data = await readProjectResponse(response);

    if (!response.ok || !data.success || !data.brief) {
      throw new Error(
        data.error || 'FABI AI could not prepare your project brief.'
      );
    }

    currentProjectBrief = data.brief;

    renderProjectBrief(currentProjectBrief);

    projectReview.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest'
    });

  } catch (error) {
    currentProjectBrief = null;
    projectBriefContent.replaceChildren();

    showProjectStatus(
      error.message || 'Something went wrong while preparing your brief. Please try again.',
      'error'
    );

    projectReview.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest'
    });

  } finally {
    prepareProjectButton.disabled = false;
    prepareProjectButton.textContent = 'Prepare My Project Brief';
  }
});

// Return to the conversation and make corrections
editProjectButton.addEventListener('click', () => {
  projectReview.hidden = true;
  projectStatus.textContent = '';

  aiInput.focus();
});

// Submit approved project brief
approveProjectButton.addEventListener('click', async () => {
  if (isSubmittingProject) return;

  if (!currentProjectBrief) {
    showProjectStatus(
      'Please prepare your project brief first.',
      'warning'
    );
    return;
  }

  if (currentProjectBrief.readyForReview !== true) {
    showProjectStatus(
      'Your brief is not yet ready for submission. Please continue discussing the outstanding questions with FABI AI.',
      'warning'
    );
    return;
  }

  const projectBrief = collectProjectBrief();

  if (!projectBrief.overview || projectBrief.overview.length < 20) {
    showProjectStatus(
      'Please provide a more detailed project overview before submitting.',
      'warning'
    );
    return;
  }

  if (!window.confirm(
    'Do you approve sending this project brief to the BuildWithFabi administrator?'
  )) {
    return;
  }

  isSubmittingProject = true;
  approveProjectButton.disabled = true;
  approveProjectButton.textContent = 'Sending your brief...';

  showProjectStatus(
    'Submitting your approved project brief. Please wait...',
    'info'
  );

  try {
    const response = await fetch('/api/submit-project', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        consent: true,
        projectBrief
      })
    });

    const data = await readProjectResponse(response);

    if (!response.ok || !data.success) {
      throw new Error(
        data.error || 'Your project brief could not be submitted.'
      );
    }

    showProjectStatus(
      data.message || 'Your project brief has been submitted successfully.',
      'success'
    );

    approveProjectButton.textContent = 'Project Brief Submitted';

  } catch (error) {
    showProjectStatus(
      error.message || 'Submission failed. Please try again.',
      'error'
    );

    approveProjectButton.disabled = false;
    approveProjectButton.textContent = 'Yes, Send My Project Brief';

  } finally {
    isSubmittingProject = false;
    projectReview.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest'
    });
  }
});


import './ui-upgrades.js';

// ===== BUILDWITHFABI CONTACT FORM BACKEND =====

const contactForm = document.querySelector('.contact-form');

if (contactForm && !contactForm.dataset.backendConnected) {
  contactForm.dataset.backendConnected = 'true';

  const contactStatus = document.createElement('p');
  contactStatus.className = 'contact-status';
  contactStatus.setAttribute('role', 'status');
  contactStatus.setAttribute('aria-live', 'polite');

  contactForm.insertAdjacentElement('afterend', contactStatus);

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const submitButton = contactForm.querySelector(
      'button[type="submit"]'
    );

    const originalButtonContent = submitButton.innerHTML;
    const formData = new FormData(contactForm);

    const inquiry = {
      name: formData.get('name'),
      email: formData.get('email'),
      project_type: formData.get('project_type'),
      message: formData.get('message'),
      website: formData.get('_honey')
    };

    submitButton.disabled = true;
    submitButton.textContent = 'Sending your inquiry...';

    contactStatus.className = 'contact-status is-loading';
    contactStatus.textContent = 'Please wait while we send your inquiry.';

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(inquiry)
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || 'Your inquiry could not be sent. Please try again.'
        );
      }

      contactStatus.className = 'contact-status is-success';
      contactStatus.textContent = data.message;

      contactForm.reset();

    } catch (error) {
      contactStatus.className = 'contact-status is-error';
      contactStatus.textContent =
        error.message || 'Something went wrong. Please try again.';

    } finally {
      submitButton.disabled = false;
      submitButton.innerHTML = originalButtonContent;
    }
  });
}

// ===== END CONTACT FORM BACKEND =====

