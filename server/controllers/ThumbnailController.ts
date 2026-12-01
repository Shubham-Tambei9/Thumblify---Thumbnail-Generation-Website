import { Request, Response } from "express";
import Thumbnail from "../models/Thumbnail";
import { GenerateContentConfig, HarmBlockThreshold, HarmCategory } from "@google/genai";
import ai from "../configs/ai";
import { v2 as cloudinary } from 'cloudinary'

const stylePrompts = {
    'Bold & Graphic': 'eye-catching thumbnail, bold typography, vibrant colors, expressive facial reaction, dramatic lighting, high contrast, click-worthy composition, professional style',
    'Tech/Futuristic': 'futuristic thumbnail, sleek modern design, digital UI elements, glowing accents, holographic effects, cyber-tech aesthetic, sharp lighting, high-tech atmosphere',
    'Minimalist': 'minimalist thumbnail, clean layout, simple shapes, limited color palette, plenty of negative space, modern flat design, clear focal point',
    'Photorealistic': 'photorealistic thumbnail, ultra-realistic lighting, natural skin tones, candid moment, DSLR-style photography, lifestyle realism, shallow depth of field',
    'Illustrated': 'illustrated thumbnail, custom digital illustration, stylized characters, bold outlines, vibrant colors, creative cartoon or vector art style',
}

const colorSchemeDescriptions = {
    vibrant: 'vibrant and energetic colors, high saturation, bold contrasts, eye-catching palette',
    sunset: 'warm sunset tones, orange pink and purple hues, soft gradients, cinematic glow',
    forest: 'natural green tones, earthy colors, calm and organic palette, fresh atmosphere',
    neon: 'neon glow effects, electric blues and pinks, cyberpunk lighting, high contrast glow',
    purple: 'purple-dominant color palette, magenta and violet tones, modern and stylish mood',
    monochrome: 'black and white color scheme, high contrast, dramatic lighting, timeless aesthetic',
    ocean: 'cool blue and teal tones, aquatic color palette, fresh and clean atmosphere',
    pastel: 'soft pastel colors, low saturation, gentle tones, calm and friendly aesthetic',
}


export const generateThumbnail = async (req: Request, res: Response)=>{
    let thumbnailId: unknown = null;
    try {
        const {userId} = req.session;
        const {title,prompt: user_prompt, style, aspect_ratio, color_scheme, text_overlay} = req.body;

        const thumbnail = await Thumbnail.create({
            userId,
            title,
            prompt_used: user_prompt,
            user_prompt,
            style,
            aspect_ratio,
            color_scheme,
            text_overlay,
            isGenerating: true
        })
        thumbnailId = thumbnail._id;

        const model = 'gemini-3-pro-image-preview';

        const generationConfig: GenerateContentConfig = {
            maxOutputTokens: 32768,
            temperature: 1,
            topP: 0.95,
            responseModalities: ['IMAGE'],
            imageConfig: {
                aspectRatio: aspect_ratio || '16:9',
                imageSize: '1k',
            },
            safetySettings: [
                {
                    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
                },
                {
                    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
                },
                {
                    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
                },
                {
                    category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
                },
            ]
        }

          let prompt = `Create a ${stylePrompts[style as keyof typeof stylePrompts]} for: "${title}"`;

          if(color_scheme){
            prompt += ` Use a ${colorSchemeDescriptions[color_scheme as keyof typeof colorSchemeDescriptions]} color scheme.`
          }

          if(user_prompt){
            prompt += ` Additional details: ${user_prompt}.`
          }

          prompt += ` The thumbnail should be ${aspect_ratio || '16:9'}, visually stunning, and designed to maximize click-through rate. Make it bold, professional, and impossible to ignore.`

          // Generate the image using the ai model
          const response: any = await ai.models.generateContent({
                 model,
                 contents: [prompt],
                 config: generationConfig
          })

          // Check if the response is valid
          if(!response?.candidates?.[0]?.content?.parts){
            throw new Error('Unexpected response')
          }

          const parts = response.candidates[0].content.parts;

          let finalBuffer: Buffer | null = null;

          for(const part of parts){
            if(part.inlineData){
            finalBuffer = Buffer.from(part.inlineData.data, 'base64')
          }
        }

        if(!finalBuffer){
            throw new Error('No image returned by the model')
        }

        // Upload straight from memory: no temp file on disk (serverless file systems are read-only)
        const uploadResult = await cloudinary.uploader.upload(
            `data:image/png;base64,${finalBuffer.toString('base64')}`,
            {resource_type:'image'}
        )

        thumbnail.image_url = uploadResult.secure_url; // https link, safe to show on an https site
        thumbnail.isGenerating = false;
        await thumbnail.save()

        res.json({message: 'Thumbnail Generated', thumbnail})

    } catch (error: any) {
          console.log(error);
          // Don't leave a record stuck in "generating" forever
          if(thumbnailId){
              await Thumbnail.findByIdAndDelete(thumbnailId).catch(()=>{});
          }
          res.status(500).json({message: error.message});
    }
}

// Controllers For Thumbnail Deletion
export const deleteThumbnail = async (req: Request, res: Response)=>{
    try {
        const {id} = req.params;
        const {userId} = req.session;

        // Match on both id AND owner: users can only delete their own thumbnails
        const deleted = await Thumbnail.findOneAndDelete({_id:id, userId})
        if(!deleted){
            return res.status(404).json({ message: 'Thumbnail not found' });
        }

        res.json({ message: 'Thumbnail deleted successfully' });
    } catch (error: any) {
         console.log(error);
        res.status(500).json({message: error.message});
    }
}