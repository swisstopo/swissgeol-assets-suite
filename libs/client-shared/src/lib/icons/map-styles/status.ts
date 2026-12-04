export const workflowStatusColors = {
  Draft: { rgb: [172, 180, 189], stroke: '#131B22' },
  InReview: { rgb: [245, 158, 11], stroke: '#78350F' },
  Reviewed: { rgb: [20, 175, 184], stroke: '#13474E' },
  Published: { rgb: [16, 185, 129], stroke: '#064E3B' },
  RequestedChanges: { rgb: [229, 57, 64], stroke: '#801519' },
} as const;

const makeStatusIconData = ({
  id,
  rgb: [r, g, b],
  stroke,
}: {
  id: string;
  rgb: readonly [number, number, number];
  stroke: string;
}) => `
    <svg width="30" height="30" viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg">
    <g filter="url(#filter0_d_${id})">
    <mask id="path-1-inside-1_${id}" fill="white">
    <path d="M7 8C7 7.44772 7.44772 7 8 7H22C22.5523 7 23 7.44772 23 8V22C23 22.5523 22.5523 23 22 23H8C7.44772 23 7 22.5523 7 22V8Z"/>
    </mask>
    <path d="M7 8C7 7.44772 7.44772 7 8 7H22C22.5523 7 23 7.44772 23 8V22C23 22.5523 22.5523 23 22 23H8C7.44772 23 7 22.5523 7 22V8Z" fill="rgb(${r}, ${g}, ${b})"/>
    <path d="M7 7H23H7ZM23 23H7H23ZM8 23C6.34315 23 5 21.6569 5 20V10C5 8.34315 6.34315 7 8 7H9C9 7 9 7.44772 9 8V22C9 22.5523 9 23 9 23H8ZM23 7V23V7Z" fill="${stroke}" mask="url(#path-1-inside-1_${id})"/>
    </g>
    <defs>
    <filter id="filter0_d_${id}" x="2" y="4" width="26" height="26" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
    <feFlood flood-opacity="0" result="BackgroundImageFix"/>
    <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/>
    <feMorphology radius="1" operator="erode" in="SourceAlpha" result="effect1_dropShadow_${id}"/>
    <feOffset dy="2"/>
    <feGaussianBlur stdDeviation="3"/>
    <feColorMatrix type="matrix" values="0 0 0 0 ${r / 255} 0 0 0 0 ${g / 255} 0 0 0 0 ${b / 255} 0 0 0 0.4 0"/>
    <feBlend mode="normal" in2="BackgroundImageFix" result="effect1_dropShadow_${id}"/>
    <feBlend mode="normal" in="SourceGraphic" in2="effect1_dropShadow_${id}" result="shape"/>
    </filter>
    </defs>
    </svg>
  `;

const makeStatusIcon = <Name extends string>(name: Name, status: keyof typeof workflowStatusColors) => ({
  data: makeStatusIconData({ id: name.replaceAll('-', '_'), ...workflowStatusColors[status] }),
  name,
});

export const statusDraftIcon = makeStatusIcon('status-draft', 'Draft');
export const statusInReviewIcon = makeStatusIcon('status-in-review', 'InReview');
export const statusReviewedIcon = makeStatusIcon('status-reviewed', 'Reviewed');
export const statusPublishedIcon = makeStatusIcon('status-published', 'Published');
export const statusRequestedChangesIcon = makeStatusIcon('status-requested-changes', 'RequestedChanges');
