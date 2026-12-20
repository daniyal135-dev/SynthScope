import { BookOpen, BrainCircuit, Eye, FileText, Scale, ShieldQuestion, Workflow, type LucideIcon } from 'lucide-react';

export type KnowledgeCategory = 'basics' | 'detection' | 'technical' | 'ethics';

export type Block =
  | { type: 'p'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'steps'; items: { title: string; text: string }[] }
  | { type: 'callout'; tone: 'info' | 'warn'; text: string };

export type Article = {
  slug: string;
  title: string;
  excerpt: string;
  category: KnowledgeCategory;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  minutes: number;
  icon: LucideIcon;
  featured?: boolean;
  sections: { heading: string; blocks: Block[] }[];
};

export const KNOWLEDGE_CATEGORIES: { id: KnowledgeCategory; label: string }[] = [
  { id: 'basics', label: 'Basics' },
  { id: 'detection', label: 'Spotting fakes' },
  { id: 'technical', label: 'How it works' },
  { id: 'ethics', label: 'Ethics & safety' },
];

export const ARTICLES: Article[] = [
  {
    slug: 'what-are-deepfakes',
    title: 'What are deepfakes?',
    excerpt: 'Where synthetic media comes from, the main ways it is made, and why it matters.',
    category: 'basics',
    level: 'Beginner',
    minutes: 5,
    icon: BookOpen,
    featured: true,
    sections: [
      {
        heading: 'A short definition',
        blocks: [
          {
            type: 'p',
            text: 'A deepfake is an image, video, audio clip or text that was created or altered by a machine-learning model so that it looks or sounds authentic. The term started with face-swap videos, but today it covers any convincing synthetic media.',
          },
        ],
      },
      {
        heading: 'How synthetic media is made',
        blocks: [
          {
            type: 'list',
            items: [
              'Face swapping: an autoencoder learns two faces and maps the expression of one onto the identity of the other.',
              'GANs (generative adversarial networks): a generator and a discriminator compete until the generator produces realistic faces or scenes.',
              'Diffusion models: tools like Stable Diffusion, DALL·E and Midjourney turn random noise into an image step by step, guided by a text prompt.',
              'Large language models: generate fluent articles, reviews and messages that read like human writing.',
              'Voice cloning: a few seconds of speech can be enough to imitate someone’s voice.',
            ],
          },
        ],
      },
      {
        heading: 'Why it matters',
        blocks: [
          {
            type: 'p',
            text: 'Synthetic media has creative and accessibility uses, but it is also used for fraud, non-consensual imagery, impersonation and misinformation. Because generation keeps getting cheaper and better, verification has to be a routine habit rather than a special investigation.',
          },
          {
            type: 'callout',
            tone: 'info',
            text: 'The goal of tools like SynthScope is to add evidence to a decision, not to replace human judgement.',
          },
        ],
      },
    ],
  },
  {
    slug: 'how-synthscope-detects',
    title: 'How SynthScope detects synthetic media',
    excerpt: 'The three detectors behind SynthScope: a Vision Transformer, frame aggregation, and DeBERTa-v3.',
    category: 'technical',
    level: 'Intermediate',
    minutes: 7,
    icon: BrainCircuit,
    featured: true,
    sections: [
      {
        heading: 'Images: Vision Transformer (ViT)',
        blocks: [
          {
            type: 'p',
            text: 'Uploaded images are resized to 224 × 224 pixels and normalised, then split into 16 × 16 patches. A ViT-Base model fine-tuned on real and AI-generated images classifies the whole image as real or fake and returns a probability for each.',
          },
          {
            type: 'p',
            text: 'To explain the decision, SynthScope combines attention rollout (which patches the transformer attended to) with gradient saliency (which pixels most changed the output) into a heatmap. Warm colours mark regions that pushed the score toward “synthetic”.',
          },
        ],
      },
      {
        heading: 'Video: frame-by-frame aggregation',
        blocks: [
          {
            type: 'steps',
            items: [
              { title: 'Sample frames', text: 'One frame per second is extracted, up to 30 frames.' },
              { title: 'Score each frame', text: 'Every frame runs through the same image model.' },
              { title: 'Aggregate', text: 'If half or more of the frames are classified as fake, the video is reported as fake. The most suspicious frames are listed.' },
            ],
          },
          {
            type: 'callout',
            tone: 'warn',
            text: 'This approach does not model motion between frames, so artefacts that only appear over time (for example lip-sync drift) can be missed.',
          },
        ],
      },
      {
        heading: 'Text: DeBERTa-v3',
        blocks: [
          {
            type: 'p',
            text: 'Text is cleaned and tokenised, and a DeBERTa-v3-base encoder with a classification head estimates whether it was written by a person or generated by a language model. Only the first 512 tokens are scored, so very long documents are judged by their opening.',
          },
        ],
      },
      {
        heading: 'Confidence and “uncertain”',
        blocks: [
          {
            type: 'p',
            text: 'Each verdict comes with the model’s confidence. When the top probability is below 60%, SynthScope reports the result as uncertain instead of forcing a real/fake call.',
          },
        ],
      },
    ],
  },
  {
    slug: 'spot-visual-cues',
    title: 'Spotting fakes with your own eyes',
    excerpt: 'A practical checklist of visual artefacts that often give AI images and deepfake videos away.',
    category: 'detection',
    level: 'Beginner',
    minutes: 6,
    icon: Eye,
    sections: [
      {
        heading: 'In images',
        blocks: [
          {
            type: 'list',
            items: [
              'Hands and fingers: extra, fused or bent fingers are still a common failure.',
              'Text and logos: letters that melt into shapes or signs that don’t spell real words.',
              'Accessories: mismatched earrings, glasses that merge into skin, asymmetric collars.',
              'Hair and edges: strands that dissolve into the background or halo around the head.',
              'Lighting: shadows pointing in different directions, or eye reflections that don’t match.',
              'Backgrounds: warped lines, repeating textures or objects that make no physical sense.',
            ],
          },
        ],
      },
      {
        heading: 'In video',
        blocks: [
          {
            type: 'list',
            items: [
              'Unnatural blinking or a fixed stare.',
              'Lip movements that drift out of sync with the audio.',
              'Flicker or blur around the jaw and hairline when the head turns.',
              'Skin that looks too smooth compared with the neck or hands.',
            ],
          },
          {
            type: 'callout',
            tone: 'warn',
            text: 'Newer generators fix many of these cues. Their absence does not prove a file is real.',
          },
        ],
      },
    ],
  },
  {
    slug: 'ai-text-signs',
    title: 'AI-generated text: signals and pitfalls',
    excerpt: 'What text detectors look for, and why their scores must be read carefully.',
    category: 'detection',
    level: 'Intermediate',
    minutes: 5,
    icon: FileText,
    sections: [
      {
        heading: 'Common signals',
        blocks: [
          {
            type: 'list',
            items: [
              'Very even sentence length and structure across a whole passage.',
              'Generic, balanced phrasing with few concrete details, names or dates.',
              'Over-use of transitional phrases and summarising conclusions.',
              'Confident statements of facts that cannot be verified.',
            ],
          },
        ],
      },
      {
        heading: 'Why scores can be wrong',
        blocks: [
          {
            type: 'list',
            items: [
              'Short texts (a sentence or two) give the model too little evidence.',
              'Non-native and very formal human writing can look “machine-like”.',
              'Human editing of AI text, or paraphrasing tools, can hide the signal.',
            ],
          },
          {
            type: 'callout',
            tone: 'warn',
            text: 'Never use a text-detector score alone to accuse someone of using AI. Treat it as one signal among many.',
          },
        ],
      },
    ],
  },
  {
    slug: 'verification-workflow',
    title: 'A five-step verification workflow',
    excerpt: 'How to check a suspicious file end to end, combining SynthScope with open-source techniques.',
    category: 'basics',
    level: 'Beginner',
    minutes: 4,
    icon: Workflow,
    sections: [
      {
        heading: 'The workflow',
        blocks: [
          {
            type: 'steps',
            items: [
              { title: 'Find the source', text: 'Who posted it first? Check the account’s history and whether reputable outlets report the same thing.' },
              { title: 'Reverse search', text: 'Use reverse image search to find older or original versions of the picture or video frame.' },
              { title: 'Inspect the file', text: 'Look for the visual cues in “Spotting fakes”, and check metadata where it survives.' },
              { title: 'Run a detector', text: 'Analyse the file in SynthScope and read the heatmap and explanation, not only the verdict.' },
              { title: 'Decide and document', text: 'Combine all evidence, record what you found, and share it in the forum or archive if useful.' },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'limitations',
    title: 'Limits of automatic detection',
    excerpt: 'Why no detector is perfect, and how to interpret results responsibly.',
    category: 'technical',
    level: 'Advanced',
    minutes: 5,
    icon: ShieldQuestion,
    sections: [
      {
        heading: 'Where detectors struggle',
        blocks: [
          {
            type: 'list',
            items: [
              'New generators: a model trained on older generators may not recognise the newest ones.',
              'Heavy compression and resizing: social media re-encoding destroys many subtle artefacts.',
              'Partial edits: a small manipulated region inside a real photo can be outweighed by the authentic rest.',
              'Adversarial changes: noise added on purpose can fool a classifier.',
              'Unusual real photos: rare lighting, filters or art styles can be flagged as synthetic.',
            ],
          },
        ],
      },
      {
        heading: 'Reading a result',
        blocks: [
          {
            type: 'p',
            text: 'A high confidence score means the model is sure according to what it learned. It does not mean the answer is correct. Treat “uncertain” results as a prompt for more investigation, and treat every result as one piece of evidence.',
          },
        ],
      },
    ],
  },
  {
    slug: 'ethics-and-safety',
    title: 'Ethics, consent and safe sharing',
    excerpt: 'Handling suspected deepfakes without causing more harm.',
    category: 'ethics',
    level: 'Beginner',
    minutes: 4,
    icon: Scale,
    sections: [
      {
        heading: 'Guidelines',
        blocks: [
          {
            type: 'list',
            items: [
              'Don’t re-share harmful or intimate synthetic media, even to debunk it. Describe it instead.',
              'Respect privacy: avoid uploading other people’s private material without a good reason.',
              'Label clearly: when you publish a finding, say what you checked and how confident you are.',
              'Report abuse to the platform where it was posted and, where appropriate, to authorities.',
            ],
          },
          {
            type: 'callout',
            tone: 'info',
            text: 'Laws on synthetic media differ by country and are changing quickly. Check the rules that apply where you are.',
          },
        ],
      },
    ],
  },
];

export function findArticle(slug: string) {
  return ARTICLES.find((a) => a.slug === slug);
}
