# How to Add Your Images

## Required Images

### 1. Profile Photos
Create a `public/profile/` folder and add:
- `your-main-photo.jpg` - Main hero section photo (square, 400x400px recommended)
- `your-photo.jpg` - About section photo (landscape, 600x400px recommended)

### 2. Certificate Images
Create a `public/certificates/` folder and add:
- `fullstack-cert.jpg` - Full Stack Web Development Certificate
- `react-cert.jpg` - React Developer Certification
- `js-cert.jpg` - JavaScript Algorithms Certificate
- `aws-cert.jpg` - AWS Cloud Practitioner Certificate

### 3. Resume/CV
Add your resume as:
- `public/resume.pdf` - Your CV/Resume file

## Image Guidelines

### Profile Photos:
- **Format**: JPG or PNG
- **Size**: 400x400px (square) for main photo, 600x400px for about section
- **Quality**: High resolution, professional appearance
- **Background**: Clean, professional background preferred

### Certificate Images:
- **Format**: JPG or PNG
- **Size**: 800x600px recommended
- **Quality**: Clear, readable text
- **Content**: Should show certificate title, issuing organization, and your name

## File Structure
```
public/
├── profile/
│   ├── your-main-photo.jpg
│   └── your-photo.jpg
├── certificates/
│   ├── fullstack-cert.jpg
│   ├── react-cert.jpg
│   ├── js-cert.jpg
│   └── aws-cert.jpg
└── resume.pdf
```

## Updating Links
Don't forget to update:
1. GitHub URL in Hero component
2. LinkedIn URL in Hero component
3. Email address in Hero component
4. Certificate credential URLs in About component

## Tips
- Use professional, high-quality images
- Ensure certificates are clearly readable
- Keep file sizes reasonable (under 2MB each)
- Use consistent naming conventions
- Test all images load correctly