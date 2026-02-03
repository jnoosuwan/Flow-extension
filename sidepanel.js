document.addEventListener('DOMContentLoaded', function () {
  const apiKeyInput = document.getElementById('apiKey');
  const saveKeyBtn = document.getElementById('saveKeyBtn');
  const apiStatus = document.getElementById('apiStatus');
  const generateBtn = document.getElementById('generateBtn');
  const createVideoBtn = document.getElementById('createVideoBtn');
  const runAutomationBtn = document.getElementById('runAutomationBtn');
  const runBatchBtn = document.getElementById('runBatchBtn');
  const batchCountInput = document.getElementById('batchCount');
  const status = document.getElementById('status');
  const outputPrompt = document.getElementById('outputPrompt');

  const styleSelect = document.getElementById('style');
  const topicInput = document.getElementById('topic');
  const characterInput = document.getElementById('character');
  const sceneInput = document.getElementById('scene');
  const moodInput = document.getElementById('mood');
  const dialogueInput = document.getElementById('dialogue');
  const tabBtns = document.querySelectorAll('.tab-btn');

  const STORAGE_KEY = 'gemini_api_key';
  let currentMode = 'video';

  function showStatus(element, message, type = '') {
    element.textContent = message;
    element.className = 'status-text ' + type;
    setTimeout(function () {
      element.textContent = '';
      element.className = 'status-text';
    }, 3000);
  }

  function switchTab(mode) {
    currentMode = mode;
    tabBtns.forEach(function (btn) {
      if (btn.dataset.mode === mode) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  tabBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      switchTab(this.dataset.mode);
    });
  });

  function loadApiKey() {
    chrome.storage.local.get([STORAGE_KEY], function (result) {
      if (result[STORAGE_KEY]) {
        apiKeyInput.value = result[STORAGE_KEY];
      }
    });
  }

  function saveApiKey() {
    const key = apiKeyInput.value.trim();
    if (!key) {
      showStatus(apiStatus, 'กรุณาใส่ API Key', 'error');
      return;
    }
    chrome.storage.local.set({ [STORAGE_KEY]: key }, function () {
      showStatus(apiStatus, 'บันทึก API Key แล้ว!', 'success');
    });
  }

  async function callGemini(apiKey, formData, mode) {
    const { topic, character, scene, mood, dialogue, style } = formData;
    const modeLabel = mode === 'video' ? 'video generation' : 'image generation';

    const styleMapping = {
      'educate': 'EDUCATIONAL',
      'comedy': 'COMEDY',
      'storytelling': 'STORYTELLING',
      'promo': 'PROMOTIONAL',
      'quick': 'QUICK RECAP'
    };

    const stylePacingMapping = {
      'educate': 'STEADY EDUCATIONAL',
      'comedy': 'DYNAMIC COMEDY',
      'storytelling': 'CINEMATIC STORYTELLING',
      'promo': 'POLISHED PROMO',
      'quick': 'FAST PACED RECAP'
    };

    let jsonSchema = '';

    if (mode === 'video') {
      jsonSchema = `Return ONLY valid JSON with these fields:
{
  "stylePacing": "${stylePacingMapping[style]}",
  "action": "brief action derived directly from topic",
  "cameraShot": "medium shot OR close-up OR wide shot OR establishing shot",
  "cameraMove": "dolly in OR dolly out OR pan left OR pan right OR slight zoom"
}

IMPORTANT:
- Return ONLY valid JSON, no markdown, no explanations.
- DO NOT rewrite Scene/Character/Mood - those will be preserved verbatim from user input.
- You are ONLY responsible for generating stylePacing, action, cameraShot, and cameraMove fields.

=== USER PROVIDED DATA (FOR CONTEXT ONLY) ===
Topic: ${topic}
Character: ${character}
Scene: ${scene}
Mood: ${mood}
Style: ${style}`;
    } else if (mode === 'image') {
      jsonSchema = `Return ONLY valid JSON with these fields:
{
  "styleLabel": "${styleMapping[style]}",
  "actionPose": "brief action or pose derived directly from topic",
  "composition": "centered hero shot OR rule of thirds OR medium framing OR wide shot OR close-up",
  "lighting": "soft cinematic lighting OR global illumination OR ambient lighting OR dramatic lighting"
}

IMPORTANT:
- Return ONLY valid JSON, no markdown, no explanations.
- DO NOT rewrite Scene/Character/Mood - those will be preserved verbatim from user input.
- You are ONLY responsible for generating styleLabel, actionPose, composition, and lighting fields.

=== USER PROVIDED DATA (FOR CONTEXT ONLY) ===
Topic: ${topic}
Character: ${character}
Scene: ${scene}
Mood: ${mood}
Style: ${style}`;
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: jsonSchema }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1024,
            responseMimeType: 'application/json'
          }
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || `API error: ${response.status}`);
      }

      const data = await response.json();

      if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
        throw new Error('Invalid response format from API');
      }

      const generatedText = data.candidates[0].content.parts[0].text.trim();

      if (!generatedText) {
        throw new Error('Empty response from API');
      }

      let jsonData;
      try {
        jsonData = JSON.parse(generatedText);
      } catch (parseError) {
        throw new Error('Failed to parse JSON from API response. Please try again.');
      }

      return jsonData;
    } catch (error) {
      throw error;
    }
  }

  async function generatePrompt() {
    const apiKey = apiKeyInput.value.trim();

    if (!apiKey) {
      showStatus(status, 'กรุณาใส่และบันทึก Gemini API Key', 'error');
      return false;
    }

    const formData = {
      topic: topicInput.value.trim(),
      character: characterInput.value.trim(),
      scene: sceneInput.value.trim(),
      mood: moodInput.value.trim(),
      dialogue: dialogueInput.value.trim(),
      style: styleSelect.value
    };

    if (!formData.topic || !formData.character || !formData.scene || !formData.mood) {
      showStatus(status, 'กรุณากรอกข้อมูลให้ครบทุกช่อง (หัวข้อ, ตัวละคร, ฉาก, อารมณ์)', 'error');
      return false;
    }

    generateBtn.disabled = true;
    generateBtn.textContent = 'กำลังสร้าง...';
    status.textContent = '';

    try {
      const jsonData = await callGemini(apiKey, formData, currentMode);

      let dialogueFinal;
      if (formData.dialogue.trim()) {
        dialogueFinal = formData.dialogue;
      } else {
        if (currentMode === 'video') {
          dialogueFinal = 'Natural spoken dialogue that fits the action and scene (10-20 words)';
        } else {
          dialogueFinal = 'Natural spoken line that fits the action and scene (NOT shown as text in image)';
        }
      }

      let finalPrompt = '';

      if (currentMode === 'video') {
        finalPrompt = `${jsonData.stylePacing}. 3D cartoon cinematic animation, high-quality, soft global illumination, detailed materials, expressive characters, family-friendly.
Scene: ${formData.scene}
Character: ${formData.character}
Action: ${jsonData.action}
Dialogue (spoken): ${dialogueFinal}
Mood: ${formData.mood}
Camera: ${jsonData.cameraShot}, ${jsonData.cameraMove}
Duration: 6-10 seconds
Constraints: no logos, no text, no watermark, no subtitles, no violence, no gore`;
      } else if (currentMode === 'image') {
        const dialogueNote = formData.dialogue.trim()
          ? `implied spoken line: "${formData.dialogue}" (NOT shown as text)`
          : 'implied spoken line fits the scene (NOT shown as text)';

        finalPrompt = `${jsonData.styleLabel}. 3D cartoon cinematic still image, high-quality, soft global illumination, detailed materials, expressive characters, family-friendly.
Scene: ${formData.scene}
Character: ${formData.character}
Action/pose: ${jsonData.actionPose}
Dialogue note: ${dialogueNote}
Mood: ${formData.mood}
Composition: ${jsonData.composition}
Lighting: ${jsonData.liting}
Constraints: no logos, no on-screen text, no watermark, no subtitles, no text overlays, no violence, no gore`;
      }

      outputPrompt.value = finalPrompt;
      const modeText = currentMode === 'video' ? '(Video)' : '(Image)';
      showStatus(status, `สร้าง Prompt ${modeText} เรียบร้อย!`, 'success');
      return true;
    } catch (error) {
      console.error('Error generating prompt:', error);
      let errorMessage = error.message;
      if (errorMessage.includes('API_KEY_INVALID') || errorMessage.includes('401')) {
        errorMessage = 'API Key ไม่ถูกต้อง กรุณาตรวจสอบและบันทึกใหม่';
      } else if (errorMessage.includes('NETWORK_ERROR') || errorMessage.includes('Failed to fetch')) {
        errorMessage = 'ข้อผิดพลาดเครือข่าย กรุณาตรวจสอบการเชื่อมต่อ';
      } else if (errorMessage.includes('Empty response')) {
        errorMessage = 'API ส่งค่าว่างกลับมา กรุณาลองใหม่';
      } else if (errorMessage.includes('Failed to parse JSON')) {
        errorMessage = 'ไม่สามารถประมวลผลลัพธ์จาก AI กรุณาลองใหม่';
      }
      showStatus(status, errorMessage, 'error');
      return false;
    } finally {
      generateBtn.disabled = false;
      generateBtn.textContent = 'สร้าง Prompt';
    }
  }



  async function pasteAndCreateOnFlowTab(promptText, mode) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab) {
        showStatus(status, 'ไม่พบแท็บที่เปิดอยู่', 'error');
        return;
      }

      if (!tab.url || !tab.url.startsWith('https://labs.google/fx/tools/flow/')) {
        showStatus(status, 'กรุณาเปิดหน้า Google Flow ก่อน', 'error');
        return;
      }

      const selectorImage = '#__next > div.sc-c7ee1759-1.crzReP > div > div > div.sc-b0c0bd7-1.kvzLFA > div > div.sc-897c0dbb-0.eHacXb > div.sc-77366d4e-0.eaiEre > div > div.sc-408537d4-0.eBSqXt > div.sc-408537d4-1.eiHkev > button.sc-c177465c-1.gdArnN.sc-408537d4-2.gdXWm > span';
      const selectorVideo = null; // No auto-click for video in this legacy function, or use same? User focused on new button.

      const fallbackSelector = mode === 'image' ? selectorImage : selectorVideo;

      const result = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        args: [{
          elementId: 'PINHOLE_TEXT_AREA_ELEMENT_ID',
          promptText: promptText,
          fallbackSelector: fallbackSelector,
          mode: mode
        }],
        func: async function (injectionData) {
          const delay = ms => new Promise(res => setTimeout(res, ms));
          const ta = document.getElementById(injectionData.elementId);

          if (!ta) {
            return { ok: false, step: 'textarea_not_found' };
          }

          ta.focus();
          ta.value = injectionData.promptText;
          ta.dispatchEvent(new Event('input', { bubbles: true }));
          ta.dispatchEvent(new Event('change', { bubbles: true }));

          await delay(500);

          let createButton = null;
          const btnSelector = injectionData.mode === 'image' ? injectionData.fallbackSelector : null;

          const buttonsWithCreate = Array.from(document.querySelectorAll('button'))
            .filter(function (btn) {
              const text = (btn.textContent || '').trim();
              const ariaLabel = (btn.getAttribute('aria-label') || '').trim();
              const title = (btn.getAttribute('title') || '').trim();
              const lowerText = text.toLowerCase();
              const lowerAria = ariaLabel.toLowerCase();
              const lowerTitle = title.toLowerCase();
              return lowerText.includes('create') ||
                lowerAria.includes('create') ||
                lowerTitle.includes('create');
            });

          if (buttonsWithCreate.length > 0) {
            createButton = buttonsWithCreate[0];
          } else if (injectionData.fallbackSelector) {
            const spanElement = document.querySelector(injectionData.fallbackSelector);
            if (spanElement) {
              const buttonElement = spanElement.closest('button');
              if (buttonElement) {
                createButton = buttonElement;
              }
            }
          }

          if (!createButton) {
            return { ok: false, step: 'create_button_not_found' };
          }

          if (createButton.disabled) {
            return { ok: false, step: 'create_disabled' };
          }

          createButton.scrollIntoView({ block: 'center' });
          createButton.focus();
          createButton.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
          createButton.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
          createButton.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));

          return { ok: true };
        }
      });

      if (result && result[0] && result[0].result) {
        const scriptResult = result[0].result;

        if (scriptResult && scriptResult.ok) {
          showStatus(status, 'คัดลอกและวางแล้ว!', 'success');
        } else if (scriptResult.step === 'textarea_not_found') {
          showStatus(status, 'ไม่พบช่องใส่ Prompt ในหน้า Flow', 'error');
        } else if (scriptResult.step === 'create_button_not_found') {
          showStatus(status, 'ไม่พบปุ่ม Create ในหน้า Flow', 'error');
        } else if (scriptResult.step === 'create_disabled') {
          showStatus(status, 'วาง Prompt แล้ว แต่ปุ่ม Create ถูกปิดอยู่รอสักครู่...', 'warning');
        }
      }
    } catch (error) {
      console.error('Error paste and create on Flow:', error);
      showStatus(status, 'ไม่สามารถวางแล้ว Flow: ' + error.message, 'error');
    }
  }

  async function pastePromptAndClickArrow(promptText) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.url || !tab.url.startsWith('https://labs.google/fx/tools/flow/')) {
      showStatus(status, 'กรุณาเปิดหน้า Google Flow (labs.google...)', 'error');
      return;
    }

    try {
      const result = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        args: [{
          elementId: "PINHOLE_TEXT_AREA_ELEMENT_ID",
          promptText,
          waitMs: 3000,
          arrowSelector: "#__next > div.sc-c7ee1759-1.crzReP > div > div > div.sc-b0c0bd7-1.kvzLFA > div > div.sc-897c0dbb-0.eHacXb > div.sc-77366d4e-0.eaiEre > div > div > div.sc-408537d4-0.eBSqXt > div.sc-408537d4-1.eiHkev > button.sc-c177465c-1.gdArnN.sc-408537d4-2.gdXWm > i"
        }],
        func: async function (inj) {
          const delay = ms => new Promise(res => setTimeout(res, ms));

          const ta = document.getElementById(inj.elementId);
          if (!ta) return { ok: false, step: 'textarea_not_found' };

          ta.focus();
          ta.value = inj.promptText;
          ta.dispatchEvent(new Event('input', { bubbles: true }));
          ta.dispatchEvent(new Event('change', { bubbles: true }));

          await delay(inj.waitMs);

          const iElement = document.querySelector(inj.arrowSelector);
          if (!iElement) return { ok: false, step: 'arrow_not_found' };

          const button = iElement.closest('button') || iElement.parentElement;
          if (!button) return { ok: false, step: 'button_not_found' };

          if (button.disabled || button.getAttribute('aria-disabled') === 'true') {
            await delay(1000);
            if (button.disabled || button.getAttribute('aria-disabled') === 'true') {
              return { ok: false, step: 'button_disabled' };
            }
          }

          button.scrollIntoView({ block: 'center' });
          button.focus();
          button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
          button.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
          button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));

          return { ok: true };
        }
      });

      if (result && result[0] && result[0].result) {
        const r = result[0].result;
        if (r.ok) {
          showStatus(status, 'วาง Prompt แล้วกดสร้างวิดีโอแล้ว!', 'success');
        } else {
          if (r.step === 'textarea_not_found') showStatus(status, 'ไม่พบช่อง Prompt ในหน้า Flow', 'error');
          else if (r.step === 'arrow_not_found' || r.step === 'button_not_found') showStatus(status, 'ไม่พบปุ่มสร้างวิดีโอในหน้า Flow', 'error');
          else if (r.step === 'button_disabled') showStatus(status, 'ปุ่มสร้างวิดีโอยังใช้งานไม่ได้ รอสักครู่', 'warning');
          else showStatus(status, 'Error: ' + r.step, 'error');
        }
      }
    } catch (err) {
      console.error(err);
      showStatus(status, 'Extension Error: ' + err.message, 'error');
    }
  }

  async function createVideoFlow() {
    const promptText = outputPrompt.value.trim();
    if (!promptText) {
      showStatus(status, 'ไม่มี Prompt', 'error');
      return;
    }
    await pastePromptAndClickArrow(promptText);
  }

  async function runAutomation() {
    const delay = ms => new Promise(res => setTimeout(res, ms));

    // Step 1: Generate Prompt
    showStatus(status, 'กำลังเริ่มระบบอัตโนมัติ: สร้าง Prompt...', 'warning');
    const success = await generatePrompt();

    if (!success) {
      // Status is already set by generatePrompt
      return;
    }

    // Delay 2 seconds
    showStatus(status, 'สร้าง Prompt เสร็จแล้ว รอ 2 วินาที...', 'warning');
    await delay(2000);

    // Step 2: Create Video
    showStatus(status, 'กำลังส่งไปยัง Google Flow...', 'warning');
    await createVideoFlow();

    // Status update from createVideoFlow finishes the process
  }

  async function runBatchAutomation() {
    const count = parseInt(batchCountInput.value) || 1;
    const delay = ms => new Promise(res => setTimeout(res, ms));

    if (count <= 0) {
      showStatus(status, 'จำนวนต้องมากกว่า 0', 'error');
      return;
    }

    // Disable buttons
    runBatchBtn.disabled = true;
    runAutomationBtn.disabled = true;
    createVideoBtn.disabled = true;
    generateBtn.disabled = true;

    try {
      for (let i = 1; i <= count; i++) {
        showStatus(status, `[Batch ${i}/${count}] เริ่มต้นกระบวนการ...`, 'warning');

        // Use the existing logic, but we need to wait for it.
        // runAutomation is async so we can await it.
        await runAutomation(); // This handles Generate -> Wait 2s -> Paste -> Click

        if (i < count) {
          showStatus(status, `[Batch ${i}/${count}] เสร็จสิ้นรอบที่ ${i}. รอ 10 วินาที...`, 'warning');
          await delay(10000); // Wait 10 seconds between batches
        } else {
          showStatus(status, `[Batch ${i}/${count}] เสร็จสิ้นทั้งหมด!`, 'success');
        }
      }
    } catch (error) {
      console.error('Batch Error:', error);
      showStatus(status, 'เกิดข้อผิดพลาดในการทำงานแบบชุด', 'error');
    } finally {
      // Re-enable buttons
      runBatchBtn.disabled = false;
      runAutomationBtn.disabled = false;
      createVideoBtn.disabled = false;
      generateBtn.disabled = false;
    }
  }

  saveKeyBtn.addEventListener('click', saveApiKey);
  generateBtn.addEventListener('click', generatePrompt);
  createVideoBtn.addEventListener('click', createVideoFlow);
  runAutomationBtn.addEventListener('click', runAutomation);
  runBatchBtn.addEventListener('click', runBatchAutomation);
  apiKeyInput.addEventListener('keypress', function (e) {
    if (e.key === 'Enter') {
      saveApiKey();
    }
  });

  loadApiKey();
});
