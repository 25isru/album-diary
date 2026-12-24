/**
 * The public half of the key that signs Rotation's pushes. The app subscribes with it and the Cloud
 * Functions send with it; the private half is a secret on the server (VAPID_PRIVATE_KEY).
 */
export const VAPID_PUBLIC_KEY = 'BLWGBlNRA4uoK7ci2mthwC_JQbylEBDfINU174bzniIkDmMGp7XkfofumouDef8Dm2V-rRj7nUPFbfUT3LKrgHI';
