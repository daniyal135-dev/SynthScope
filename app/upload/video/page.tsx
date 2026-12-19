'use client';

import { Video } from 'lucide-react';
import { analyzeVideo } from '@/lib/api';
import { AnalyzerShell } from '@/app/components/analyze/AnalyzerShell';
import MediaAnalyzer from '@/app/components/analyze/MediaAnalyzer';

export default function VideoUpload() {
  return (
    <AnalyzerShell
      title="Video"
      accentWord="forensics"
      subtitle="Upload a clip. Frames are sampled and scored one by one, then combined into a single verdict with the most suspicious frames flagged."
    >
      <MediaAnalyzer
        config={{
          kind: 'video',
          icon: Video,
          // must match backend allow-list in analysis/views.py
          accept: '.mp4,.avi,.mov,.webm,.mkv',
          extensions: ['.mp4', '.avi', '.mov', '.webm', '.mkv'],
          maxMB: 100,
          model: 'Frame-level ViT-B/16',
          infoRows: [
            { k: 'Sampling', v: '1 frame / second' },
            { k: 'Max frames', v: '30' },
            { k: 'Verdict', v: 'Fake if ≥ 50% of frames' },
            { k: 'Typical time', v: '1 – 2 minutes' },
          ],
          stages: ['Uploading video', 'Extracting frames', 'Scoring frames with ViT', 'Aggregating frame verdicts'],
          analyze: analyzeVideo,
        }}
      />
    </AnalyzerShell>
  );
}
