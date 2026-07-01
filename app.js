/**
 * Levity Queue: Antigravity-Inspired Clinic Waiting Engine
 * Orchestrates local state, queue telemetry, real-time ticking, and simulated SMS loops.
 */

// Initial Simulated Clinics Configuration
const CLINICS_DATA = {
  aura: {
    id: 'aura',
    name: 'Aura General Health',
    waitPerPatient: 6,
    icon: 'heart',
    status: 'low',
    queue: [
      { name: 'Draco Thorne', pass: 'PASS #FL-109', timeJoined: Date.now() - 60000 * 20 },
      { name: 'Lyra Skye', pass: 'PASS #FL-110', timeJoined: Date.now() - 60000 * 10 }
    ]
  },
  zenith: {
    id: 'zenith',
    name: 'Zenith Orthopedics',
    waitPerPatient: 8,
    icon: 'activity',
    status: 'medium',
    queue: [
      { name: 'Atlas Grey', pass: 'PASS #FL-204', timeJoined: Date.now() - 60000 * 30 },
      { name: 'Nova Vance', pass: 'PASS #FL-205', timeJoined: Date.now() - 60000 * 15 },
      { name: 'Orion Stark', pass: 'PASS #FL-206', timeJoined: Date.now() - 60000 * 5 }
    ]
  },
  starlight: {
    id: 'starlight',
    name: 'Starlight Pediatrics',
    waitPerPatient: 5,
    icon: 'star',
    status: 'heavy',
    queue: [
      { name: 'Luna Frost', pass: 'PASS #FL-301', timeJoined: Date.now() - 60000 * 45 },
      { name: 'Zephyr Wild', pass: 'PASS #FL-302', timeJoined: Date.now() - 60000 * 35 },
      { name: 'Cosmo Ridge', pass: 'PASS #FL-303', timeJoined: Date.now() - 60000 * 25 },
      { name: 'Leo Vance', pass: 'PASS #FL-304', timeJoined: Date.now() - 60000 * 15 },
      { name: 'Haley Bell', pass: 'PASS #FL-305', timeJoined: Date.now() - 60000 * 5 }
    ]
  }
};

// Application State Manager
const state = {
  clinics: CLINICS_DATA,
  activeClinicId: 'zenith',
  userBooking: null, // Holds current booking details: { clinicId, name, passId, phone, urgency, initialPosition, savedMinutes }
  alertThresholdSent: false, // Prevents duplicate triggers for 10-minute warning
  zeroGAlertSent: false, // Prevents duplicate triggers for active turn
  timerInterval: null,
  wastedHoursSaved: 0.0,
  audioEnabled: true,
  audioCtx: null
};

let radarAnimationId = null;

// Circular Progress Configuration
const CIRCLE_RADIUS = 75;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS; // ~471.24px

document.addEventListener('DOMContentLoaded', () => {
  initParticles();
  initTimeDisplay();
  renderClinicsList();
  populateClinicSelects();
  
  // Set Zenith as active in Doctor Panel by default
  updateAdminView('zenith');

  // Cosmic Sound Controller
  const soundToggle = document.getElementById('btn-sound-toggle');
  if (soundToggle) {
    soundToggle.addEventListener('click', () => {
      state.audioEnabled = !state.audioEnabled;
      const soundOn = document.getElementById('sound-on-icon');
      const soundOff = document.getElementById('sound-off-icon');
      const textSpan = soundToggle.querySelector('span');
      
      if (state.audioEnabled) {
        soundOn.style.display = 'block';
        soundOff.style.display = 'none';
        soundToggle.classList.remove('muted');
        textSpan.textContent = 'Chimes On';
        playSoftPing();
      } else {
        soundOn.style.display = 'none';
        soundOff.style.display = 'block';
        soundToggle.classList.add('muted');
        textSpan.textContent = 'Muted';
      }
    });
  }

  // Interactive SMS Panel Submit
  const smsInput = document.getElementById('sms-user-input');
  const smsSendBtn = document.getElementById('btn-sms-send');
  if (smsInput && smsSendBtn) {
    const submitSMS = () => {
      const text = smsInput.value.trim();
      if (!text) return;
      smsInput.value = '';
      sendUserReplySMS(text);
      handleChatbotInput(text);
    };
    smsSendBtn.addEventListener('click', submitSMS);
    smsInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitSMS();
    });
  }

  // Form Submissions
  document.getElementById('booking-form').addEventListener('submit', handleNewBooking);

  // Patient Actions
  document.getElementById('btn-postpone').addEventListener('click', handleUserPostpone);
  document.getElementById('btn-cancel-pass').addEventListener('click', handleAbandonPass);

  // Admin Actions
  document.getElementById('btn-admin-next').addEventListener('click', handleAdminNext);
  document.getElementById('btn-admin-delay').addEventListener('click', handleAdminDelay);
  document.getElementById('btn-admin-emergency').addEventListener('click', handleAdminEmergencyVIP);
  document.getElementById('admin-clinic-select').addEventListener('change', (e) => {
    state.activeClinicId = e.target.value;
    updateAdminView(state.activeClinicId);
  });

  // Load from local storage if existing session
  loadPersistentState();
});

// Setup ambient particle system
function initParticles() {
  const container = document.getElementById('cosmic-particles');
  for (let i = 0; i < 40; i++) {
    const p = document.createElement('div');
    p.classList.add('ambient-particle');
    p.style.left = `${Math.random() * 100}vw`;
    p.style.top = `${Math.random() * 100}vh`;
    p.style.animationDuration = `${10 + Math.random() * 20}s`;
    p.style.animationDelay = `${-Math.random() * 15}s`;
    p.style.width = `${1 + Math.random() * 4}px`;
    p.style.height = p.style.width;
    container.appendChild(p);
  }
}

// Keep the clock on the phone synchronized
function initTimeDisplay() {
  const timeEl = document.getElementById('phone-time');
  const updatePhoneTime = () => {
    const now = new Date();
    timeEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  };
  updatePhoneTime();
  setInterval(updatePhoneTime, 60000);
}

// Native Web Audio API Cosmic Chime Synthesizer Engine
function getAudioContext() {
  if (!state.audioCtx) {
    state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return state.audioCtx;
}

function playSoftPing() {
  if (!state.audioEnabled) return;
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') ctx.resume();

    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime); // A5 note

    gainNode.gain.setValueAtTime(0.06, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch (err) {
    console.warn("Audio Context blocked or failed:", err);
  }
}

function playWarningChime() {
  if (!state.audioEnabled) return;
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') ctx.resume();

    // Dual-tone minor third for a warning shift
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(440, ctx.currentTime); // A4
    osc1.frequency.setValueAtTime(392, ctx.currentTime + 0.15); // G4

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
    osc2.frequency.setValueAtTime(466.16, ctx.currentTime + 0.15); // Bb4

    gainNode.gain.setValueAtTime(0.06, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);

    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc1.start();
    osc2.start();
    osc1.stop(ctx.currentTime + 0.6);
    osc2.stop(ctx.currentTime + 0.6);
  } catch (err) {
    console.warn("Warning audio failed:", err);
  }
}

function playLandingAlert() {
  if (!state.audioEnabled) return;
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') ctx.resume();

    // Ascending major arpeggio for Zero-Gravity landing!
    const notes = [261.63, 329.63, 392.00, 523.25]; // C4 -> E4 -> G4 -> C5
    
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.12);
      
      oscGain.gain.setValueAtTime(0.03, ctx.currentTime + idx * 0.12);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.12 + 0.5);
      
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      
      osc.start(ctx.currentTime + idx * 0.12);
      osc.stop(ctx.currentTime + idx * 0.12 + 0.5);
    });
  } catch (err) {
    console.warn("Landing audio failed:", err);
  }
}

// Render available clinics in Patient Portal booking tab
function renderClinicsList() {
  const container = document.getElementById('clinic-cards-container');
  container.innerHTML = '';

  Object.values(state.clinics).forEach(clinic => {
    const card = document.createElement('div');
    card.classList.add('clinic-card');
    if (clinic.id === state.activeClinicId) card.classList.add('selected');
    card.dataset.id = clinic.id;

    const wait = clinic.queue.length * clinic.waitPerPatient;
    const statusText = clinic.status === 'low' ? 'Smooth Float' : clinic.status === 'medium' ? 'Moderate Drift' : 'Heavy Gravity';
    
    card.innerHTML = `
      <div class="clinic-name">${clinic.name}</div>
      <div class="clinic-meta">
        <span>
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          ${clinic.queue.length} waiting
        </span>
        <span>
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          ~${wait}m wait
        </span>
        <span class="status-badge ${clinic.status}">${statusText}</span>
      </div>
    `;

    card.addEventListener('click', () => {
      document.querySelectorAll('.clinic-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      state.activeClinicId = clinic.id;
      document.getElementById('admin-clinic-select').value = clinic.id;
      updateAdminView(clinic.id);
    });

    container.appendChild(card);
  });
}

// Populate Clinic list select box in Doctor Desk
function populateClinicSelects() {
  const select = document.getElementById('admin-clinic-select');
  select.innerHTML = '';
  Object.values(state.clinics).forEach(clinic => {
    const opt = document.createElement('option');
    opt.value = clinic.id;
    opt.textContent = clinic.name;
    if (clinic.id === state.activeClinicId) opt.selected = true;
    select.appendChild(opt);
  });
}

// Update Admin View with clinic waitlist timeline
function updateAdminView(clinicId) {
  const clinic = state.clinics[clinicId];
  if (!clinic) return;

  // Active patient displays
  const activePatientEl = document.getElementById('admin-active-patient');
  if (clinic.queue.length > 0 && clinic.activePatient) {
    activePatientEl.textContent = clinic.activePatient.name;
  } else if (clinic.queue.length > 0) {
    activePatientEl.textContent = 'Awaiting Call';
  } else {
    activePatientEl.textContent = 'None (Empty)';
  }

  // Queue List Timeline
  const queueContainer = document.getElementById('admin-queue-container');
  queueContainer.innerHTML = '';

  if (clinic.queue.length === 0) {
    queueContainer.innerHTML = `
      <div style="text-align: center; color: var(--c-muted); padding: 1.5rem; font-size: 0.85rem;">
        No patients floating in queue.
      </div>
    `;
    return;
  }

  clinic.queue.forEach((patient, index) => {
    const item = document.createElement('div');
    item.classList.add('admin-queue-item');

    let badgeClass = '';
    let badgeText = `${index + 1}`;
    if (index === 0) {
      item.classList.add('current');
      badgeText = 'UP NEXT';
    }

    const isUser = state.userBooking && 
                   state.userBooking.clinicId === clinicId && 
                   patient.pass === state.userBooking.passId;

    if (isUser) {
      item.classList.add('user');
      badgeText = 'YOU';
    }

    item.innerHTML = `
      <div>
        <span style="font-weight: 600; color: white;">${patient.name}</span>
        <span style="font-size: 0.75rem; color: var(--c-muted); margin-left: 0.5rem;">(${patient.pass})</span>
      </div>
      <span class="status-badge ${isUser ? 'low' : index === 0 ? 'heavy' : ''}" style="padding: 0.15rem 0.5rem; font-size: 0.7rem;">
        ${badgeText}
      </span>
    `;

    queueContainer.appendChild(item);
  });
}

// Process New Booking from Patient Form
function handleNewBooking(e) {
  e.preventDefault();
  const nameInput = document.getElementById('patient-name');
  const phoneInput = document.getElementById('patient-phone');
  const urgencySelect = document.getElementById('float-urgency');
  
  const clinicId = state.activeClinicId;
  const clinic = state.clinics[clinicId];
  const patientName = nameInput.value.trim();
  const patientPhone = phoneInput.value.trim();
  
  if (!patientName) return;

  const randomIdNum = Math.floor(100 + Math.random() * 900);
  const passId = `PASS #FL-${randomIdNum}`;

  const newPatient = {
    name: patientName,
    pass: passId,
    timeJoined: Date.now(),
    urgency: urgencySelect.value
  };

  // Add user to clinic queue
  clinic.queue.push(newPatient);

  // Setup user booking structure
  state.userBooking = {
    clinicId: clinicId,
    name: patientName,
    passId: passId,
    phone: patientPhone,
    urgency: urgencySelect.value,
    initialPosition: clinic.queue.length,
    savedMinutes: 0,
    startTime: Date.now()
  };

  state.alertThresholdSent = false;
  state.zeroGAlertSent = false;

  // Persist State
  savePersistentState();

  // Trigger Interface transitions
  document.getElementById('booking-section').style.display = 'none';
  document.getElementById('active-ticket-section').style.display = 'block';
  
  // Re-render
  renderClinicsList();
  updateAdminView(clinicId);
  updatePatientTicket();
  startRadarAnimation();
  playSoftPing();

  // Send onboarding simulated SMS
  sendSMS(`🛰️ Gravity Shield Activated! Slot reserved at ${clinic.name}. Position: #${clinic.queue.length} in orbit. Est. Wait: ~${(clinic.queue.length) * clinic.waitPerPatient} mins. Stay comfortable anywhere, we will hail you when turn is near!`, [
    { text: 'Delay slot 15 mins', action: 'sms-delay' }
  ]);

  // Start the ticking engine for saved wasted hours simulation
  startTelemetryTicking();
}

// Live Queue Telemetry Clock
function startTelemetryTicking() {
  if (state.timerInterval) clearInterval(state.timerInterval);

  state.timerInterval = setInterval(() => {
    if (!state.userBooking) {
      clearInterval(state.timerInterval);
      return;
    }

    // Accumulate saved wasted hours (1 second of real-time = 0.5 minutes of wait time saved for prototyping display)
    state.userBooking.savedMinutes += 0.5;
    state.wastedHoursSaved = (state.userBooking.savedMinutes / 60).toFixed(2);
    
    updatePatientTicket();
  }, 1000);
}

// Calculate and render patient ticket telemetry
function updatePatientTicket() {
  if (!state.userBooking) return;

  const booking = state.userBooking;
  const clinic = state.clinics[booking.clinicId];
  
  // Find user's index in the queue
  const queueIndex = clinic.queue.findIndex(p => p.pass === booking.passId);

  // Handle case where user is removed from queue (e.g. by admin next call)
  if (queueIndex === -1) {
    if (clinic.activePatient && clinic.activePatient.pass === booking.passId) {
      // User is currently being called!
      renderActiveTurnState();
    } else {
      // User abandoned or served and dismissed
      handleAbandonPass();
    }
    return;
  }

  const patientsAhead = queueIndex;
  const waitMinutes = (queueIndex + 1) * clinic.waitPerPatient;
  
  // Gravity Level Indicator Calculation
  // Starts at 100% and decreases as user approaches the front
  let gravityPercent = 100;
  if (booking.initialPosition > 1) {
    gravityPercent = Math.max(0, Math.round((patientsAhead / (booking.initialPosition - 1)) * 100));
  } else {
    gravityPercent = queueIndex === 0 ? 0 : 100;
  }

  // Update elements
  document.getElementById('ticket-clinic-name').textContent = clinic.name;
  document.getElementById('ticket-pass-id').textContent = booking.passId;
  document.getElementById('ticket-saved-hours').textContent = `${state.wastedHoursSaved}h`;
  
  // Orb positions display
  const positionDisplay = document.getElementById('ticket-position-display');
  const waitDisplay = document.getElementById('ticket-wait-display');
  
  if (queueIndex === 0) {
    positionDisplay.textContent = 'Up Next!';
    waitDisplay.textContent = 'Prepare to land';
    document.getElementById('ticket-current-status').textContent = 'Zero Gravity';
    
    // Add glowing pulse classes
    const cardEl = document.getElementById('zerog-ticket-container');
    cardEl.classList.remove('animate-float');
    cardEl.classList.add('animate-pulse-glow');

    // Trigger next-up SMS alert if not already sent
    if (!state.alertThresholdSent) {
      state.alertThresholdSent = true;
      triggerHapticBuzz();
      playWarningChime();
      sendSMS(`🚨 LEVITY UPDATE: You are now "UP NEXT" at ${clinic.name}. Please head directly to the reception lobby or Room 3.`, [
        { text: 'Delay arrival by 15m', action: 'sms-delay' }
      ]);
    }
  } else {
    positionDisplay.textContent = `${patientsAhead} Ahead`;
    waitDisplay.textContent = `~${waitMinutes} Mins`;
    document.getElementById('ticket-current-status').textContent = 'Orbiting';
    
    const cardEl = document.getElementById('zerog-ticket-container');
    cardEl.classList.remove('animate-pulse-glow');
    cardEl.classList.add('animate-float');
  }

  // Set circular stroke dashboard progress
  const progressCircle = document.getElementById('progress-circle');
  // At 100% gravity, progress stroke is empty. At 0% gravity, progress circle is filled.
  const progressRatio = (100 - gravityPercent) / 100;
  const offset = CIRCLE_CIRCUMFERENCE - (progressRatio * CIRCLE_CIRCUMFERENCE);
  progressCircle.style.strokeDashoffset = offset;

  // Set Gravity percentage readout
  const gravityReadout = document.getElementById('gravity-percentage');
  gravityReadout.querySelector('span').textContent = `${gravityPercent}%`;
  
  // Style gravity readout colors dynamically
  if (gravityPercent > 60) {
    gravityReadout.className = 'gravity-value';
    gravityReadout.style.color = 'var(--c-magenta)';
  } else if (gravityPercent > 15) {
    gravityReadout.className = 'gravity-value';
    gravityReadout.style.color = 'var(--c-gold)';
  } else {
    gravityReadout.className = 'gravity-value';
    gravityReadout.style.color = 'var(--c-teal)';
  }

  // Draw the SVG telemetry radar orbits
  renderOrbitRadar();
}

// User decides to Delay Turn by 15 mins
function handleUserPostpone() {
  if (!state.userBooking) return;
  
  const booking = state.userBooking;
  const clinic = state.clinics[booking.clinicId];
  
  let userIdx = clinic.queue.findIndex(p => p.pass === booking.passId);
  
  // Refinement: If user's turn is active (they were already called), pull them back into the queue
  if (userIdx === -1) {
    if (clinic.activePatient && clinic.activePatient.pass === booking.passId) {
      const pObj = clinic.activePatient;
      clinic.activePatient = null;
      clinic.queue.unshift(pObj);
      userIdx = 0;
      
      // Reset visual Zero-G banner and card states
      document.getElementById('ticket-alert').style.display = 'none';
      const cardEl = document.getElementById('zerog-ticket-container');
      cardEl.className = 'zerog-card animate-float';
      state.zeroGAlertSent = false;
    } else {
      return;
    }
  }

  const pObj = clinic.queue.splice(userIdx, 1)[0];
  
  // Move patient back in queue by 2 spots or to the end
  const targetIdx = Math.min(clinic.queue.length, userIdx + 2);
  clinic.queue.splice(targetIdx, 0, pObj);

  // Reset alert states
  state.alertThresholdSent = false;
  state.userBooking.initialPosition = clinic.queue.length;

  savePersistentState();
  updatePatientTicket();
  updateAdminView(booking.clinicId);
  renderClinicsList();

  sendSMS(`⏳ Orbit Extended. Slot delayed. Your new position is #${targetIdx + 1}. Gravity restored to safety margins.`, []);
}

// User abandons queue slot
function handleAbandonPass() {
  if (state.timerInterval) clearInterval(state.timerInterval);
  if (radarAnimationId) {
    cancelAnimationFrame(radarAnimationId);
    radarAnimationId = null;
  }

  if (state.userBooking) {
    const booking = state.userBooking;
    const clinic = state.clinics[booking.clinicId];
    
    // Remove from active clinic queue
    const idx = clinic.queue.findIndex(p => p.pass === booking.passId);
    if (idx !== -1) {
      clinic.queue.splice(idx, 1);
    }
    
    // Check if user was actively called
    if (clinic.activePatient && clinic.activePatient.pass === booking.passId) {
      clinic.activePatient = null;
    }

    sendSMS(`❌ Ticket #FL-${booking.passId.split('-')[1]} abandoned. Your capsule has safely detached. Safe travels!`, []);
  }

  state.userBooking = null;
  state.alertThresholdSent = false;
  state.zeroGAlertSent = false;
  state.wastedHoursSaved = 0.0;

  localStorage.removeItem('levity_state');

  // Reset panels
  document.getElementById('booking-section').style.display = 'block';
  document.getElementById('active-ticket-section').style.display = 'none';
  document.getElementById('ticket-alert').style.display = 'none';

  // Clean form
  document.getElementById('patient-name').value = '';

  renderClinicsList();
  updateAdminView(state.activeClinicId);
}

// CLINIC CONTROL DESK ACTIONS

// Call Next Patient (Serves the front patient)
function handleAdminNext() {
  const clinic = state.clinics[state.activeClinicId];
  if (!clinic || clinic.queue.length === 0) return;

  // Move front patient to Active Patient slot
  const nextPatient = clinic.queue.shift();
  clinic.activePatient = nextPatient;

  // Save state
  savePersistentState();

  // If the patient is the user
  if (state.userBooking && nextPatient.pass === state.userBooking.passId) {
    renderActiveTurnState();
  }

  renderClinicsList();
  updateAdminView(state.activeClinicId);
  
  if (state.userBooking) {
    updatePatientTicket();
  }
}

// Inject Delay (+5m)
function handleAdminDelay() {
  const clinic = state.clinics[state.activeClinicId];
  if (!clinic || clinic.queue.length === 0) return;

  // Triggering visual alert on phone
  triggerHapticBuzz();
  playWarningChime();

  // Send delay SMS to user if user is in this clinic
  if (state.userBooking && state.userBooking.clinicId === state.activeClinicId) {
    sendSMS(`⚠️ CLOG DETECTED: Clinical emergency at ${clinic.name} has disrupted orbits. All times delayed by ~5 mins. Thank you for floating outside!`, [
      { text: 'Postpone 15m further', action: 'sms-delay' }
    ]);
  }

  renderClinicsList();
  updateAdminView(state.activeClinicId);
  if (state.userBooking) {
    updatePatientTicket();
  }
}

// Inject Emergency VIP Patient (inserts patient ahead of user)
function handleAdminEmergencyVIP() {
  const clinic = state.clinics[state.activeClinicId];
  if (!clinic) return;

  const vipName = ['Stella Drift', 'Dr. Orion (Priority)', 'Commander Nova', 'Solar Flare'][Math.floor(Math.random() * 4)];
  const vipPass = `PASS #VIP-${Math.floor(100 + Math.random() * 900)}`;

  const vipPatient = {
    name: vipName,
    pass: vipPass,
    timeJoined: Date.now(),
    urgency: 'urgent'
  };

  // Insert VIP at position 1 (second overall) or immediately at position 0 if empty
  if (clinic.queue.length <= 1) {
    clinic.queue.unshift(vipPatient);
  } else {
    // Insert VIP at index 1 to push current orbiting folks back
    clinic.queue.splice(1, 0, vipPatient);
  }

  savePersistentState();

  // Alert user via SMS if they got bumped back
  if (state.userBooking && state.userBooking.clinicId === state.activeClinicId) {
    triggerHapticBuzz();
    playWarningChime();
    sendSMS(`☄️ GRAVITY DISRUPTION: An urgent medical capsule has entered Zenith orbit ahead of you. Your queue index adjusted. Live telemetry updated.`, []);
  }

  renderClinicsList();
  updateAdminView(state.activeClinicId);
  if (state.userBooking) {
    updatePatientTicket();
  }
}

// User's Turn Reached UI updates
function renderActiveTurnState() {
  if (!state.userBooking) return;

  const booking = state.userBooking;
  const clinic = state.clinics[booking.clinicId];

  // Show ticket-alert banner inside Patient Panel
  const banner = document.getElementById('ticket-alert');
  banner.style.display = 'flex';
  document.getElementById('alert-text').textContent = `Zero Gravity Reached! Room 3 is ready for you. Proceed to boarding desk now.`;

  // Update Orb Content
  const positionDisplay = document.getElementById('ticket-position-display');
  const waitDisplay = document.getElementById('ticket-wait-display');
  positionDisplay.textContent = 'TURN ACTIVE';
  waitDisplay.textContent = 'Room 3';
  waitDisplay.style.color = 'var(--c-teal)';

  // Fill Progress Circle fully
  const progressCircle = document.getElementById('progress-circle');
  progressCircle.style.strokeDashoffset = 0;

  // Set Gravity percentage to 0%
  const gravityReadout = document.getElementById('gravity-percentage');
  gravityReadout.querySelector('span').textContent = '0%';
  gravityReadout.style.color = 'var(--c-teal)';
  
  // Style ticket card
  const cardEl = document.getElementById('zerog-ticket-container');
  cardEl.className = 'zerog-card animate-pulse-teal';

  // Send turn active SMS
  if (!state.zeroGAlertSent) {
    state.zeroGAlertSent = true;
    triggerHapticBuzz();
    playLandingAlert();
    sendSMS(`🎯 ZERO GRAVITY REACHED! Patient ${booking.name}, you have landed at the front of the queue. Room 3 is ready. Click below to confirm check-in.`, [
      { text: 'Confirm Lobby Check-In', action: 'sms-checkin' }
    ]);
  }
}

// SIMULATED VIRTUAL MOBILE SMS SYSTEM

// Post SMS to messaging thread
function sendSMS(messageText, actionButtons = []) {
  playSoftPing();
  const thread = document.getElementById('sms-message-thread');
  
  const msgEl = document.createElement('div');
  msgEl.classList.add('sms-bubble', 'incoming');
  
  // Timestamp
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  let actionsHtml = '';
  if (actionButtons && actionButtons.length > 0) {
    actionButtons.forEach(btn => {
      actionsHtml += `<button class="sms-interactive-btn" data-action="${btn.action}">${btn.text}</button>`;
    });
  }

  msgEl.innerHTML = `
    <div>${messageText}</div>
    ${actionsHtml}
    <div class="sms-time">${timeStr}</div>
  `;

  // Attach button action handlers
  msgEl.querySelectorAll('.sms-interactive-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const action = e.target.dataset.action;
      
      // User replies visually
      const userReplyText = e.target.textContent;
      sendUserReplySMS(userReplyText);

      // Execute actions
      if (action === 'sms-delay') {
        setTimeout(() => handleUserPostpone(), 800);
      } else if (action === 'sms-checkin') {
        setTimeout(() => {
          sendSMS(`✅ Welcome inside! Boarding confirmed. Enjoy your consultation. Float Pass closed.`, []);
          setTimeout(() => handleAbandonPass(), 1500);
        }, 800);
      }

      // Disable buttons inside this bubble to prevent double clicks
      msgEl.querySelectorAll('.sms-interactive-btn').forEach(b => b.remove());
    });
  });

  thread.appendChild(msgEl);
  thread.scrollTop = thread.scrollHeight;
}

// User triggers an outgoing SMS via interactive reply
function sendUserReplySMS(replyText) {
  const thread = document.getElementById('sms-message-thread');
  const msgEl = document.createElement('div');
  msgEl.classList.add('sms-bubble', 'outgoing');

  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  msgEl.innerHTML = `
    <div>${replyText}</div>
    <div class="sms-time">${timeStr}</div>
  `;

  thread.appendChild(msgEl);
  thread.scrollTop = thread.scrollHeight;
}

// Buzz phone visually when receiving alert
function triggerHapticBuzz() {
  const phone = document.getElementById('sms-phone');
  phone.classList.remove('virtual-buzz');
  // Trigger reflow to restart animation
  void phone.offsetWidth; 
  phone.classList.add('virtual-buzz');
}

// SIMULATED INTERACTIVE SMS CHATBOT
function handleChatbotInput(text) {
  const input = text.toLowerCase().trim();
  
  // Show a typing delay for natural feel
  setTimeout(() => {
    if (!state.userBooking) {
      sendSMS("🤖 LevityBot: Active Float Pass not found. Please reserve a slot in the Patient Portal to launch interactive SMS control loops!");
      return;
    }
    
    const booking = state.userBooking;
    const clinic = state.clinics[booking.clinicId];
    
    if (input === 'help' || input === '?') {
      sendSMS(`🛰️ Available SMS Commands:\n• "status" — Check orbit positions & telemetry\n• "delay" — Push your slot back 15 minutes\n• "abandon" — Cancel ticket and exit queue\n• "help" — Display this list`);
    } 
    else if (input === 'status' || input === 'where' || input === 'check' || input === 'queue') {
      const idx = clinic.queue.findIndex(p => p.pass === booking.passId);
      if (idx === -1) {
        if (clinic.activePatient && clinic.activePatient.pass === booking.passId) {
          sendSMS(`🎯 TARGET DEPLOYED: Zero gravity is reached. Room 3 is ready! Boarding passes active. Proceed inside.`);
        } else {
          sendSMS(`⚠️ Queue sync failed. Your ticket is inactive.`);
        }
      } else {
        const gravityPercent = Math.max(0, Math.round((idx / (booking.initialPosition || 1)) * 100));
        sendSMS(`🛰️ Telemetry Sync: Position #${idx + 1} in Zenith orbit. Est. Wait: ~${(idx + 1) * clinic.waitPerPatient} mins. Gravity levels: ${gravityPercent}%.`);
      }
    } 
    else if (input.includes('delay') || input.includes('postpone') || input.includes('wait') || input === 'later') {
      sendSMS("⏳ Shift requested. Moving your capsule back in orbit...");
      setTimeout(() => {
        handleUserPostpone();
      }, 500);
    } 
    else if (input.includes('abandon') || input.includes('cancel') || input.includes('exit') || input === 'stop') {
      sendSMS("❌ Safe orbit detachment initiated. Removing your card...");
      setTimeout(() => {
        handleAbandonPass();
      }, 800);
    } 
    else {
      const replies = [
        `🤖 LevityBot: Connection secured. Dr. ${clinic.name.split(' ')[0]} queue is moving smoothly. Keep resting outside! Text "status" to sync or "delay" to defer.`,
        `🤖 LevityBot: Gravity shield is holding. Rest easy. Type "status" to check index or "help" for controls.`,
        `🤖 LevityBot: Capsule in stable orbit. We will ping you when you are up next! Send "delay" if you need extra time.`
      ];
      sendSMS(replies[Math.floor(Math.random() * replies.length)]);
    }
  }, 600);
}

// DYNAMIC SVG TELEMETRY RADAR DRAWING
function renderOrbitRadar() {
  const radarGroup = document.getElementById('radar-patients');
  if (!radarGroup) return;
  
  radarGroup.innerHTML = '';
  
  if (!state.userBooking) return;
  
  const booking = state.userBooking;
  const clinic = state.clinics[booking.clinicId];
  if (!clinic) return;
  
  const queue = clinic.queue;
  
  queue.forEach((patient, index) => {
    const isUser = patient.pass === booking.passId;
    
    // Position circles on orbits based on queue depth
    let radius = 88;
    if (index === 0) {
      radius = 35; // Inner Orbit
    } else if (index <= 2) {
      radius = 65; // Mid Orbit
    }
    
    // Derive a unique but stable base angle for this ticket using its digits
    const passNum = parseInt(patient.pass.replace(/\D/g, '')) || index;
    const baseAngle = (passNum * 47) % 360;
    
    // Slow drift based on current timestamp
    const driftSpeed = 3000; // larger is slower
    const theta = (baseAngle + (Date.now() / driftSpeed)) * (Math.PI / 180);
    
    // Convert to SVG space (Center is cx=100, cy=100)
    const cx = 100 + radius * Math.cos(theta);
    const cy = 100 + radius * Math.sin(theta);
    
    // Group container
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', `radar-patient-orb ${isUser ? 'user-patient' : ''}`);
    
    // Draw Orb Circle
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', cx);
    circle.setAttribute('cy', cy);
    circle.setAttribute('r', isUser ? '6.5' : '4');
    
    let orbFill = '#67e8f9'; // cyan light
    if (isUser) {
      orbFill = 'var(--c-violet)';
    } else if (index === 0) {
      orbFill = 'var(--c-teal)'; // Next up is teal
    }
    circle.setAttribute('fill', orbFill);
    
    if (isUser) {
      circle.setAttribute('stroke', '#ffffff');
      circle.setAttribute('stroke-width', '1.5');
    }
    
    // Title/tooltip hover
    const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    title.textContent = `${patient.name} (${isUser ? 'You' : '#' + (index + 1)})`;
    circle.appendChild(title);
    
    g.appendChild(circle);
    
    // Orbit Ring halo around the user's specific dot
    if (isUser) {
      const halo = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      halo.setAttribute('cx', cx);
      halo.setAttribute('cy', cy);
      halo.setAttribute('r', '11');
      halo.setAttribute('fill', 'none');
      halo.setAttribute('stroke', 'var(--c-violet)');
      halo.setAttribute('stroke-width', '0.75');
      halo.setAttribute('stroke-dasharray', '2 2');
      halo.setAttribute('opacity', '0.75');
      g.appendChild(halo);
    }
    
    radarGroup.appendChild(g);
  });
}

// 60 FPS SMOOTH RADAR ANIMATION LOOP
function startRadarAnimation() {
  if (radarAnimationId) cancelAnimationFrame(radarAnimationId);
  
  function animLoop() {
    if (!state.userBooking) {
      radarAnimationId = null;
      return;
    }
    renderOrbitRadar();
    radarAnimationId = requestAnimationFrame(animLoop);
  }
  
  radarAnimationId = requestAnimationFrame(animLoop);
}

// PERSISTENCE UTILITIES

function savePersistentState() {
  const stateToSave = {
    clinics: state.clinics,
    activeClinicId: state.activeClinicId,
    userBooking: state.userBooking,
    alertThresholdSent: state.alertThresholdSent,
    zeroGAlertSent: state.zeroGAlertSent,
    wastedHoursSaved: state.wastedHoursSaved
  };
  localStorage.setItem('levity_state', JSON.stringify(stateToSave));
}

function loadPersistentState() {
  const saved = localStorage.getItem('levity_state');
  if (!saved) return;

  try {
    const parsed = JSON.parse(saved);
    state.clinics = parsed.clinics;
    state.activeClinicId = parsed.activeClinicId;
    state.userBooking = parsed.userBooking;
    state.alertThresholdSent = parsed.alertThresholdSent;
    state.zeroGAlertSent = parsed.zeroGAlertSent;
    state.wastedHoursSaved = parsed.wastedHoursSaved;

    // Resynchronize forms/selects
    document.getElementById('admin-clinic-select').value = state.activeClinicId;

    if (state.userBooking) {
      document.getElementById('booking-section').style.display = 'none';
      document.getElementById('active-ticket-section').style.display = 'block';
      
      // Resume Ticking
      startTelemetryTicking();
      updatePatientTicket();
    }

    renderClinicsList();
    updateAdminView(state.activeClinicId);
    if (state.userBooking) {
      startRadarAnimation();
    }
  } catch (err) {
    console.error("Error restoring persistent state:", err);
  }
}
