# Interactive 360 Training Tool Brief

## Goal

Build a web-based training tool that uses Insta360 footage to place users inside a scene and present interactive training content at specific points in time and space.

Typical examples:

- site safety walkthroughs
- equipment familiarisation
- customer service simulations
- compliance training
- guided inspections

## Core Experience

The user should be able to:

1. open a 360 training module in a browser
2. look around freely inside the scene
3. see hotspots, prompts, or guided overlays placed in the 360 environment
4. click or gaze-select content to open text, images, audio, or questions
5. progress through a structured lesson or scenario
6. optionally complete checkpoints, quizzes, or decision branches

## Recommended Delivery Model

For the first version, build this as a browser-based application.

Why:

- easiest to distribute internally
- runs on desktop, tablet, mobile, and VR headsets with a browser
- avoids app-store friction
- faster to prototype and test with stakeholders

## Recommended Technical Approach

### Frontend

- React or Next.js for the application shell
- `@photo-sphere-viewer/core` or `Marzipano` for 360 media viewing
- custom hotspot and overlay layer for training interactions

If you want stronger headset support later, add WebXR support after the core browser experience is working.

### Content Model

Store each training module as:

- one 360 video or panorama
- metadata for timed hotspots
- overlay content blocks
- quiz/checkpoint definitions
- branching rules if needed

Suggested structure:

```json
{
  "id": "fire-safety-intro",
  "title": "Fire Safety Introduction",
  "media": {
    "type": "video360",
    "src": "/media/fire-safety.mp4"
  },
  "hotspots": [
    {
      "id": "extinguisher",
      "time": 18.5,
      "yaw": 1.2,
      "pitch": -0.1,
      "label": "Fire extinguisher",
      "action": {
        "type": "panel",
        "contentId": "extinguisher-info"
      }
    }
  ]
}
```

### Admining Content

There are two realistic options:

1. hard-code JSON modules for the prototype
2. create a lightweight CMS/editor later for non-technical staff

Start with JSON. It is faster and will let you validate the training format before building tooling around it.

## Suggested MVP

The first usable version should include:

- one 360 training module
- video playback inside a 360 viewer
- timed hotspots anchored by yaw/pitch
- side panel for training content
- next/previous step flow
- one quiz interaction
- completion state tracking

That is enough to prove whether the format works before investing in authoring tools or analytics.

## Feature Roadmap

### Phase 1: Prototype

- single training module
- desktop and tablet support
- click hotspots
- simple quiz
- completion summary

### Phase 2: Production MVP

- multiple modules
- user login or SSO
- progress saving
- analytics
- authorable content files
- subtitles and accessibility improvements

### Phase 3: Advanced Training

- scenario branching
- scoring
- manager reporting
- LMS integration via SCORM or xAPI
- WebXR headset mode

## Media Considerations For Insta360 Footage

- export in equirectangular 360 format
- compress aggressively enough for web delivery without making text or critical visual detail unreadable
- keep bitrate and resolution balanced for target devices
- consider separate encodes for desktop and mobile
- stabilise footage if camera movement is strong

Important constraint:

Long 360 videos at high resolution can become heavy quickly. For training, short focused scenes are usually more effective than one long continuous video.

## Interaction Design Guidance

Use interactions sparingly. Too many floating markers will make the scene noisy and harder to learn from.

Prefer:

- one clear learning objective per step
- a guided path with optional exploration
- large, readable hotspot targets
- a persistent progress indicator
- clear replay and help controls

Avoid:

- too many simultaneous overlays
- dense text directly inside the 360 viewport
- forcing users to hunt for tiny objects without guidance

## Accessibility Considerations

- all spoken content should have captions or transcript support
- hotspot content should also be reachable from a linear list outside the 360 scene
- keyboard navigation matters for desktop users
- provide non-360 fallback media if the audience includes users prone to motion discomfort

## Practical Stack Recommendation

If speed matters most:

- Next.js
- TypeScript
- Photo Sphere Viewer
- JSON content files
- Vercel or internal static hosting

If training standards matter early:

- same stack as above
- add xAPI event tracking
- plan for LMS integration once the interaction model is validated

## Build Plan

1. define one real training scenario
2. prepare one short Insta360 clip
3. identify 5 to 8 learning points in the scene
4. build a browser prototype with timed hotspots
5. test with real users
6. refine the interaction model before building content management

## Key Decisions To Make Early

- video 360 or static 360 panoramas
- guided lesson or open exploration
- standalone tool or LMS-connected tool
- internal authoring by developers only or by content teams later
- browser only or browser plus headset mode

## Recommendation

The best first move is to build a browser prototype around one short training scenario using a JSON-driven content model and a 360 viewer library. That keeps cost and technical risk low while proving whether people actually learn effectively from the format.
