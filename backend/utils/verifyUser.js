import jwt from 'jsonwebtoken';

export const verifyUser = (req, res, next) => {
    // Extract token from cookie or Authorization header
    const token = req.cookies.access_token;

    if (!token) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    try {
        // Verify the token using the secret
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Attach user info (e.g. userId, role) to request for downstream use
        req.user = decoded;

        // Proceed to next middleware or route
        next();
    } catch (error) {
        return res.status(400).json({ error: 'Invalid token.' });
    }
}