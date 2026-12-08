/**
 * Crisp 1px Star Citizen / Everspace 2 holographic wireframe SVG icons
 * (bullets, missiles, smart bomb, EMP pulse, shield surge, overdrive, decoy, warning, crosshair)
 */
export const ICONS = {
  // 20mm Vulcan Rotary Cannon Bullets
  gun: `<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="square">
    <path d="M4 16V8.5C4 6.5 5 5 5.5 4C6 5 7 6.5 7 8.5V16H4Z"/>
    <path d="M8.5 16V7C8.5 5 9.5 3.2 10 2.2C10.5 3.2 11.5 5 11.5 7V16H8.5Z"/>
    <path d="M13 16V8.5C13 6.5 14 5 14.5 4C15 5 16 6.5 16 8.5V16H13Z"/>
    <line x1="3" y1="18" x2="17" y2="18"/>
  </svg>`,

  // AIM-9X Short-Range IR Missile (agile sidewinder + IR seeker arc)
  aim9x: `<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="square">
    <path d="M10 2.5L12 6V15.5H8V6L10 2.5Z"/>
    <path d="M8 7L5 9.5V11L8 9.5M12 7L15 9.5V11L12 9.5"/>
    <path d="M8 13.5L5.5 16.5H8M12 13.5L14.5 16.5H12"/>
    <circle cx="10" cy="2.5" r="1.2"/>
  </svg>`,

  // AIM-120D BVR Radar Missile (long sleek twin-fin AMRAAM)
  aim120d: `<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="square">
    <path d="M10 1.8L11.6 5.5V16.5H8.4V5.5L10 1.8Z"/>
    <path d="M8.4 9.5L4.5 11.8H8.4M11.6 9.5L15.5 11.8H11.6"/>
    <path d="M8.4 14.5L6 17.2H8.4M11.6 14.5L14 17.2H11.6"/>
    <path d="M4 5.5A7.5 7.5 0 0 1 16 5.5" stroke-dasharray="2 2" opacity="0.65"/>
  </svg>`,

  // GBU-38 Smart Guided Bomb
  gbu38: `<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="square">
    <path d="M10 2.5C12.5 5 13 8 12.5 13H7.5C7 8 7.5 5 10 2.5Z"/>
    <path d="M7.5 13L5.5 16.5H14.5L12.5 13"/>
    <line x1="10" y1="6.5" x2="10" y2="10.5"/>
    <line x1="8" y1="8.5" x2="12" y2="8.5"/>
  </svg>`,

  // EMP Electronic Warfare Pulse
  emp: `<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M10.8 4.2L7.2 10.4H10.3L9.2 15.8L12.8 9.6H9.7L10.8 4.2Z"/>
    <path d="M4.2 6A7.5 7.5 0 0 0 4.2 14"/>
    <path d="M15.8 6A7.5 7.5 0 0 1 15.8 14"/>
    <path d="M2.2 4A10.2 10.2 0 0 0 2.2 16" opacity="0.55"/>
    <path d="M17.8 4A10.2 10.2 0 0 1 17.8 16" opacity="0.55"/>
  </svg>`,

  // Energy Shield Capacitor Surge
  shield: `<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="miter">
    <path d="M10 2.2L16.5 4.8V9.8C16.5 13.8 13.6 16.6 10 18C6.4 16.6 3.5 13.8 3.5 9.8V4.8L10 2.2Z"/>
    <path d="M10 6.5V13.5M6.8 10H13.2"/>
  </svg>`,

  // Plasma Engine Overdrive (Double Velocity Chevrons)
  overdrive: `<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="square">
    <path d="M4.5 11.5L10 6L15.5 11.5"/>
    <path d="M4.5 16L10 10.5L15.5 16"/>
    <path d="M7.5 5.2L10 2.7L12.5 5.2" opacity="0.65"/>
  </svg>`,

  // Decoy Thermal Flares / Chaff Burst
  decoy: `<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round">
    <circle cx="10" cy="10" r="2.1"/>
    <path d="M10 2.5V5.5M10 14.5V17.5M2.5 10H5.5M14.5 10H17.5"/>
    <path d="M4.7 4.7L6.8 6.8M13.2 13.2L15.3 15.3M15.3 4.7L13.2 6.8M6.8 13.2L4.7 15.3"/>
  </svg>`,

  // Target Crosshair / Fire
  fire: `<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2">
    <circle cx="10" cy="10" r="5.5"/>
    <path d="M10 1.8V5.2M10 14.8V18.2M1.8 10H5.2M14.8 10H18.2"/>
    <circle cx="10" cy="10" r="1" fill="currentColor"/>
  </svg>`,

  // Hull Structure Hexagon
  hull: `<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2">
    <path d="M10 2.5L16.5 6.2V13.8L10 17.5L3.5 13.8V6.2L10 2.5Z"/>
    <path d="M10 2.5V17.5" opacity="0.45"/>
  </svg>`,

  // Boost / Afterburner Flame
  boost: `<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round">
    <path d="M11 2.2L5.5 11H10L9 17.8L14.5 9H10L11 2.2Z"/>
  </svg>`,

  // Warning Triangle
  warn: `<svg class="sc-ico sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3">
    <path d="M10 2.8L17.8 16.5H2.2L10 2.8Z"/>
    <line x1="10" y1="8" x2="10" y2="12.2"/>
    <circle cx="10" cy="14.4" r="0.7" fill="currentColor"/>
  </svg>`,

  // Target Lock Diamond
  lock: `<svg class="sc-ico sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2">
    <path d="M10 2.5L17.5 10L10 17.5L2.5 10L10 2.5Z"/>
    <circle cx="10" cy="10" r="1.4" fill="currentColor"/>
  </svg>`,
} as const;
