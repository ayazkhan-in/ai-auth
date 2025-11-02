console.log("✅ AI Authenticity Checker content script loaded!");

const PLATFORMS = {
  CHATGPT: {
    name: "ChatGPT",
    messageSelector: '[data-message-author-role="assistant"]',
  },
  GEMINI: {
    name: "Gemini",
    messageSelector: '[data-testid="model-response"]',
  },
  CLAUDE: {
    name: "Claude",
    messageSelector: ".message",
  },
};

// Detect which platform we're on
function detectPlatform() {
  const url = window.location.hostname;
  if (url.includes("chat.openai.com") || url.includes("chatgpt.com")) return PLATFORMS.CHATGPT;
  if (url.includes("gemini.google.com")) return PLATFORMS.GEMINI;
  if (url.includes("claude.ai")) return PLATFORMS.CLAUDE;
  return null;
}

function injectAuthButton() {
  const platform = detectPlatform();
  if (!platform) {
    console.log("⚠️ No matching platform detected.");
    return;
  }

  console.log(`💡 Detected platform: ${platform.name}`);

  const assistantMessages = document.querySelectorAll(platform.messageSelector);
  console.log(`🟩 Found ${assistantMessages.length} assistant messages.`);

  if (!assistantMessages.length) return;

  const lastMessage = assistantMessages[assistantMessages.length - 1];
  if (lastMessage.querySelector(".verify-button")) {
    console.log("Button already exists — skipping reinjection.");
    return;
  }

  console.log("✅ Injecting Verify button...");

  const verifyButton = document.createElement("button");
  verifyButton.innerText = "✓ Verify";
  verifyButton.className = "verify-button";
  verifyButton.style.cssText = `
        position: absolute;
        top: 10px;
        right: 10px;
        padding: 8px 16px;
        background-color: #10a37f;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
        z-index: 1000;
        transition: background-color 0.2s;
    `;

  verifyButton.addEventListener("mouseover", () => {
    verifyButton.style.backgroundColor = "#0e916f";
  });
  verifyButton.addEventListener("mouseout", () => {
    verifyButton.style.backgroundColor = "#10a37f";
  });

  verifyButton.addEventListener("click", async () => {
    const messageContent = lastMessage.textContent?.trim();
    if (!messageContent) {
      alert("⚠️ No content found to verify!");
      return;
    }

    verifyButton.innerText = "⌛ Verifying...";
    verifyButton.disabled = true;

    try {
      console.log("🚀 Sending to backend...");
      const result = await checkWithBackend(messageContent);
      console.log("📥 Backend response:", result);
      showResult(result, lastMessage);
    } catch (error) {
      console.error("Verification failed:", error);
      showResult({ status: "error", message: "Verification failed." }, lastMessage);
    } finally {
      verifyButton.innerText = "✓ Verify";
      verifyButton.disabled = false;
    }
  });

  lastMessage.style.position = "relative";
  lastMessage.appendChild(verifyButton);
}

// ✅ Backend endpoint (use the same as your Flask `/verify` route)
const BACKEND_URL = "https://ai-auth-backend-2w6o.onrender.com/verify";

async function checkWithBackend(text) {
  try {
    const response = await fetch(BACKEND_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error("❌ API call failed:", error);
    return { status: "error", explanation: "Failed to connect to verification service." };
  }
}

function showResult(data, container) {
  const existingStatus = container.querySelector(".verify-status");
  if (existingStatus) existingStatus.remove();

  const statusEl = document.createElement("div");
  statusEl.className = "verify-status";
  statusEl.style.cssText = `
        position: absolute;
        top: 50px;
        right: 10px;
        padding: 8px 16px;
        border-radius: 4px;
        font-size: 14px;
        font-weight: bold;
        z-index: 1000;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        transition: opacity 0.3s;
    `;

  const statusConfig = {
    hallucination: {
      text: "⚠️ Possible Hallucination",
      bgColor: "#fef2f2",
      color: "#dc2626",
    },
    success: {
      text: "✅ Verified Information",
      bgColor: "#f0fdf4",
      color: "#16a34a",
    },
    error: {
      text: "❌ Verification Error",
      bgColor: "#fefce8",
      color: "#ca8a04",
    },
  };

  const config = statusConfig[data.status] || statusConfig.error;
  statusEl.textContent = config.text;
  statusEl.style.backgroundColor = config.bgColor;
  statusEl.style.color = config.color;

  container.appendChild(statusEl);
}

// Initial load
window.addEventListener("load", () => {
  console.log("🌐 Page fully loaded, injecting in 2s...");
  setTimeout(injectAuthButton, 2000);
});

// Watch for new messages dynamically
const observer = new MutationObserver(() => injectAuthButton());
observer.observe(document.body, { childList: true, subtree: true });
