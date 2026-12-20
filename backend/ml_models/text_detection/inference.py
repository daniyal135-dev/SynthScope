"""
==============================================================================
TEXT DETECTION INFERENCE SERVICE
==============================================================================

WHAT THIS FILE DOES:
This is the "glue" that connects everything together!
It uses the model and preprocessor to make predictions on text.

WHY THIS FILE EXISTS:
- model.py defines the architecture (blueprint)
- text_preprocessor.py prepares text
- THIS FILE brings them all together for actual predictions!

WHAT IT PROVIDES:
- Complete inference pipeline (text → prediction + explanation)
- Batch processing (analyze multiple texts at once)
- Human-readable explanations
- Ready-to-use service for Django API

TYPICAL WORKFLOW:
1. User uploads text through web interface
2. Django API calls TextDetectionService.predict()
3. This file loads text, preprocesses it, runs model
4. Returns: verdict, confidence, probabilities, explanation
5. Django saves results to database
6. Frontend displays results to user

FILE STRUCTURE:
1. TextDetectionService class - Main inference service
2. Methods for prediction, batch processing, and explanation generation
==============================================================================
"""

# ============== IMPORTS ==============
import torch                           # PyTorch: Deep learning framework
import os                              # File operations
import numpy as np                     # NumPy: Array operations

# Import our modules
from .model import AIGeneratedTextDetector, DEFAULT_TEXT_ENCODER
from ..errors import ModelUnavailableError
from ..preprocessing.text_preprocessor import TextPreprocessor  # Text preprocessing


class TextDetectionService:
    """
    ==============================================================================
    TEXT DETECTION SERVICE
    ==============================================================================
    
    Complete service for AI-generated text detection.
    This is what Django will use to analyze text!
    
    FEATURES:
    - Load trained model weights
    - Predict Human/AI-generated for text
    - Batch processing for multiple texts
    - Generate human-readable explanations
    - Extract attention weights for explainability
    
    USAGE IN DJANGO:
        # In views.py
        service = TextDetectionService(model_path='weights/deberta-v3-bestmodel.pth')
        result = service.predict("This is AI-generated text.")
        # result = {
        #     'verdict': 'ai-generated',
        #     'confidence': 0.95,
        #     'probabilities': {'human': 0.05, 'ai-generated': 0.95},
        #     'explanation': 'The text shows patterns typical of AI generation...'
        # }
    
    INITIALIZATION:
        # With trained model
        service = TextDetectionService(model_path='weights/deberta-v3-bestmodel.pth')
        
        # Without trained model (for testing, uses pretrained encoder weights only)
        service = TextDetectionService()
    """
    
    def __init__(self, model_path=None, device=None):
        """
        INITIALIZE DETECTION SERVICE
        
        Sets up the model and preprocessor for inference.
        
        Args:
            model_path (str): Path to trained model weights (.pth file)
                - None: Use pretrained encoder only (NOT RECOMMENDED for production!)
                - Path to .pth: Load trained weights (RECOMMENDED)
            
            device (str): Device to run inference on
                - None: Auto-detect (use GPU if available)
                - 'cpu': Force CPU
                - 'cuda': Force GPU
        
        WHAT HAPPENS HERE:
        1. Detect device (CPU or GPU)
        2. Initialize preprocessor (tokenizer)
        3. Load model (trained or base)
        4. Set model to evaluation mode
        """
        # ============== DEVICE SETUP ==============
        if device is None:
            # Auto-detect device
            self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        else:
            self.device = torch.device(device)
        
        print(f"[ok] TextDetectionService initialized on: {self.device}")

        # ============== LOAD MODEL + TOKENIZER (tokenizer must match checkpoint) ==============
        # No fallback: without the fine-tuned checkpoint the classifier head would be random and
        # every verdict meaningless, so we fail loudly and the API answers 503.
        if not model_path or not os.path.exists(model_path):
            raise ModelUnavailableError(
                f"Text model weights not found at {model_path}. Put deberta-v3-bestmodel.pth in "
                "ml_models/weights/ (or set TEXT_MODEL_URL so the start script can download it)."
            )
        checkpoint = torch.load(model_path, map_location="cpu", weights_only=False)
        if not isinstance(checkpoint, dict) or "model_state_dict" not in checkpoint:
            raise ModelUnavailableError(f"Unexpected text checkpoint format in {model_path}.")
        encoder_name = checkpoint.get("model_name", DEFAULT_TEXT_ENCODER)
        self.preprocessor = TextPreprocessor(model_name=encoder_name, max_length=512)
        self.model = AIGeneratedTextDetector(
            num_classes=checkpoint.get("num_classes", 2),
            model_name=encoder_name,
            dropout=checkpoint.get("dropout", 0.3),
            pretrained_backbone=False,
        )
        self.model.load_state_dict(checkpoint["model_state_dict"])
        del checkpoint
        for p in self.model.parameters():
            p.requires_grad_(False)
        self.model.to(self.device)
        self.model.eval()

        # Class names
        self.class_names = ['human', 'ai-generated']
    
    # Long texts are split into overlapping word windows (each well under 512 tokens) and the
    # class probabilities are averaged, so the whole text counts, not just the opening.
    WINDOW_WORDS = 320
    WINDOW_OVERLAP = 40
    MAX_WINDOWS = 8

    def _windows(self, text):
        words = text.split()
        if len(words) <= self.WINDOW_WORDS:
            return [text]
        step = self.WINDOW_WORDS - self.WINDOW_OVERLAP
        chunks = [" ".join(words[i:i + self.WINDOW_WORDS]) for i in range(0, len(words), step)]
        chunks = [c for c in chunks if c.strip()]
        if len(chunks) > self.MAX_WINDOWS:
            # keep an even spread across the document
            idx = [round(k * (len(chunks) - 1) / (self.MAX_WINDOWS - 1)) for k in range(self.MAX_WINDOWS)]
            chunks = [chunks[i] for i in sorted(set(idx))]
        return chunks

    def predict(self, text):
        """
        Returns {'verdict': 'human'|'ai-generated', 'confidence', 'probabilities', 'predicted_class',
        'sections_scored'}. Probabilities are the mean over all scored sections.
        """
        try:
            windows = self._windows(text)
            probs_sum = None
            with torch.no_grad():
                for chunk in windows:
                    encoded = self.preprocessor.tokenize(chunk)
                    logits = self.model(
                        encoded['input_ids'].to(self.device),
                        encoded['attention_mask'].to(self.device),
                    )
                    p = torch.softmax(logits, dim=1)[0].cpu()
                    probs_sum = p if probs_sum is None else probs_sum + p
            probs = (probs_sum / len(windows)).numpy()
            pred_class_idx = int(probs.argmax())
            return {
                'verdict': self.class_names[pred_class_idx],
                'confidence': float(probs[pred_class_idx]),
                'probabilities': {'human': float(probs[0]), 'ai-generated': float(probs[1])},
                'predicted_class': pred_class_idx,
                'sections_scored': len(windows),
            }
        except Exception as e:
            raise RuntimeError(f"Error during text prediction: {e}") from e

    def predict_with_explanation(self, text):
        """
        PREDICT WITH EXPLANATION
        
        Complete prediction + human-readable explanation.
        This is what you'll use in production!
        
        Args:
            text (str): Input text to analyze
        
        Returns:
            dict: Complete results containing:
                - verdict: 'human' or 'ai-generated'
                - confidence: Confidence score
                - probabilities: Dict of class probabilities
                - predicted_class: Class index
                - explanation: Human-readable explanation
        
        USAGE:
            result = service.predict_with_explanation("This is AI-generated text.")
        """
        try:
            # ============== STEP 1: GET BASIC PREDICTION ==============
            result = self.predict(text)
            
            # ============== STEP 2: GENERATE EXPLANATION ==============
            result['explanation'] = self.generate_explanation(result, text)
            
            return result
            
        except Exception as e:
            raise ValueError(f"Error during prediction with explanation: {str(e)}")
    
    def predict_batch(self, texts):
        """
        PREDICT MULTIPLE TEXTS
        
        Processes multiple texts efficiently.
        Useful for batch analysis or testing on datasets.
        
        Args:
            texts (list): List of text strings
                Example: ["Text 1", "Text 2", "Text 3"]
        
        Returns:
            list: List of result dictionaries (one per text)
        
        USAGE:
            texts = ["This is real text.", "This is AI-generated text."]
            results = service.predict_batch(texts)
        """
        try:
            results = []
            
            # Process each text
            for text in texts:
                result = self.predict(text)
                results.append(result)
            
            return results
            
        except Exception as e:
            raise ValueError(f"Error during batch prediction: {str(e)}")
    
    def generate_explanation(self, result, text=None):
        """
        GENERATE HUMAN-READABLE EXPLANATION
        
        Creates a plain-English explanation of the prediction.
        
        Args:
            result (dict): Prediction result from predict()
            text (str, optional): Original text (for detailed explanations)
        
        Returns:
            str: Human-readable explanation
        
        EXAMPLE:
        "The text is highly likely to be AI-GENERATED (95% confidence).
        The model detected patterns typical of AI-generated content, such as
        repetitive phrasing and uniform sentence structure."
        """
        verdict = result['verdict']
        confidence = result['confidence']
        prob_human = result['probabilities']['human']
        prob_ai = result['probabilities']['ai-generated']
        sections = result.get('sections_scored', 1)

        if confidence >= 0.9:
            conf_level = "very likely"
        elif confidence >= 0.7:
            conf_level = "likely"
        else:
            conf_level = "possibly"

        label = "AI-GENERATED" if verdict == 'ai-generated' else "HUMAN-WRITTEN"
        scope = (
            f"The text was scored in {sections} overlapping sections and the results were averaged. "
            if sections > 1 else ""
        )
        explanation = (
            f"The DeBERTa-v3 classifier rates this text as {conf_level} {label} "
            f"(AI-generated probability {prob_ai*100:.1f}%, human-written {prob_human*100:.1f}%). "
            f"{scope}"
            "The score reflects statistical patterns the model learned from human and AI-written "
            "examples; it does not identify specific phrases. Short or heavily edited texts are less reliable."
        )
        return explanation
    
    def get_attention_weights(self, text):
        """
        GET ATTENTION WEIGHTS FOR EXPLAINABILITY
        
        Returns attention weights to see which words the model focuses on.
        Useful for generating detailed explanations.
        
        Args:
            text (str): Input text
        
        Returns:
            list: Attention weights from all layers
                Shape: (num_layers, num_heads, seq_len, seq_len)
        """
        try:
            # Preprocess text
            encoded = self.preprocessor.tokenize(text)
            input_ids = encoded['input_ids'].to(self.device)
            attention_mask = encoded['attention_mask'].to(self.device)
            
            # Get attention weights
            with torch.no_grad():
                attentions = self.model.get_attention_weights(input_ids, attention_mask)
            
            return attentions
            
        except Exception as e:
            raise ValueError(f"Error getting attention weights: {str(e)}")


# ==============================================================================
# END OF FILE
# ==============================================================================
# 
# SUMMARY:
# This file provides the TextDetectionService class for detecting
# AI-generated text using RoBERTa-based model.
# 
# MAIN FUNCTIONS:
# 1. predict() - Basic prediction (verdict, confidence, probabilities)
# 2. predict_with_explanation() - Prediction + human-readable explanation
# 3. predict_batch() - Process multiple texts at once
# 4. generate_explanation() - Create explanation text
# 5. get_attention_weights() - Get attention for explainability
# 
# TYPICAL USAGE:
#     service = TextDetectionService(model_path='weights/deberta-v3-bestmodel.pth')
#     result = service.predict_with_explanation("This is AI-generated text.")
# ==============================================================================

