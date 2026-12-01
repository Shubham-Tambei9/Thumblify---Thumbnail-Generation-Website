import { Request, Response } from "express";
import Thumbnail from "../models/Thumbnail";

// Controllers to get All User Thumbnails
export const getUsersThumbnails = async(req: Request, res: Response)=>{
    try {
        const {userId} = req.session;

        // Only the fields the gallery needs, as plain objects (lean) for a smaller, faster response
        const thumbnails = await Thumbnail.find({userId})
            .select('title style aspect_ratio color_scheme image_url isGenerating createdAt')
            .sort({createdAt: -1})
            .lean()
        res.json({thumbnails})

    } catch (error:any) {
        console.log(error);
        res.status(500).json({message: error.message })
    }
} 
 
// Controllers to get single Thumbnail of a User
export const getThumbnailbyId = async(req: Request, res: Response)=>{
    try {
        const {userId} = req.session;
        const { id } = req.params;

        const thumbnail = await Thumbnail.findOne({userId,_id:id}).lean();
        if(!thumbnail){
            return res.status(404).json({message: 'Thumbnail not found'})
        }
        res.json({thumbnail})
        
    } catch (error:any) {
        console.log(error);
        res.status(500).json({message: error.message })
    }
} 

