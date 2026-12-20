'use client';

import { Image as ImageIcon } from 'lucide-react';
import { analyzeImage } from '@/lib/api';
import { AnalyzerShell } from '@/app/components/analyze/AnalyzerShell';
import MediaAnalyzer from '@/app/components/analyze/MediaAnalyzer';

export default function ImageUpload() {
  return (
    <AnalyzerShell
      title="Image"
      accentWord="forensics"
      subtitle="Upload a photo to check whether it is authentic or AI-generated, with a heatmap of the regions that drove the decision."
    >
      <MediaAnalyzer
        config={{
          kind: 'image',
          icon: ImageIcon,
          // must match backend allow-list in analysis/views.py
          accept: '.jpg,.jpeg,.png,.bmp,.gif',
          extensions: ['.jpg', '.jpeg', '.png', '.bmp', '.gif'],
          maxMB: 10,
          model: 'Vision Transformer · ViT-B/16',
          infoRows: [
            { k: 'Input', v: '224 × 224, normalized' },
            { k: 'Output', v: 'Real / Fake + confidence' },
            { k: 'Explainability', v: 'Attention heatmap' },
            { k: 'Uncertain below', v: '60% confidence' },
          ],
          stages: ['Uploading image', 'Preprocessing to 224 × 224', 'Running Vision Transformer', 'Building attention heatmap'],
          analyze: analyzeImage,
        }}
      />
    </AnalyzerShell>
  );
}
