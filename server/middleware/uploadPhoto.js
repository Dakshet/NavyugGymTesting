const multer = require("multer");

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_PHOTO_BYTES },
    fileFilter: (req, file, done) => {
        if (["image/jpeg", "image/jpg"].includes(file.mimetype)) return done(null, true);
        done(new Error("Unsupported photo type"));
    },
}).single("uPhoto");

// Wraps multer so a rejected file answers with our JSON error shape, not Express's HTML page.
const uploadPhoto = (req, res, next) => {
    upload(req, res, (error) => {
        if (!error) return next();
        console.error("Photo rejected:", error.message);
        return res.status(400).json({ success: false, Field: "uPhoto", Error: "Please upload a JPG photo smaller than 5 MB." })
    });
}

module.exports = {
    uploadPhoto,
}
