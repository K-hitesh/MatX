import React from 'react';
import { motion } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import { Code, Palette, Zap, Award, Download } from 'lucide-react';

const About: React.FC = () => {
  const [ref, inView] = useInView({
    triggerOnce: true,
    threshold: 0.1,
  });

  const features = [
    {
      icon: <Code size={32} />,
      title: 'Clean Code',
      description: 'Writing maintainable, scalable, and efficient code following best practices.',
    },
    {
      icon: <Palette size={32} />,
      title: 'Creative Design',
      description: 'Crafting beautiful and intuitive user interfaces with attention to detail.',
    },
    {
      icon: <Zap size={32} />,
      title: 'Performance',
      description: 'Optimizing applications for speed, accessibility, and user experience.',
    },
  ];

  // Replace these with your actual certificate data
  const certificates = [
    {
      id: 1,
      title: 'Full Stack Web Development',
      issuer: 'FreeCodeCamp',
      date: '2023',
      image: '/certificates/fullstack-cert.jpg', // Add your certificate image here
      credentialUrl: '#'
    },
    {
      id: 2,
      title: 'React Developer Certification',
      issuer: 'Meta',
      date: '2023',
      image: '/certificates/react-cert.jpg', // Add your certificate image here
      credentialUrl: '#'
    },
    {
      id: 3,
      title: 'JavaScript Algorithms',
      issuer: 'FreeCodeCamp',
      date: '2022',
      image: '/certificates/js-cert.jpg', // Add your certificate image here
      credentialUrl: '#'
    },
    {
      id: 4,
      title: 'AWS Cloud Practitioner',
      issuer: 'Amazon Web Services',
      date: '2023',
      image: '/certificates/aws-cert.jpg', // Add your certificate image here
      credentialUrl: '#'
    }
  ];

  return (
    <section id="about" className="py-20 bg-gray-800/50">
      <div className="container mx-auto px-6">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 50 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            <span className="bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
              About Me
            </span>
          </h2>
          <p className="text-xl text-gray-300 max-w-3xl mx-auto">
            I'm a passionate full-stack developer with a love for creating innovative digital solutions. 
            With expertise in modern web technologies and a keen eye for design, I bring ideas to life 
            through clean, efficient code and stunning user experiences.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-8 mb-16">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 50 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: index * 0.2, duration: 0.8 }}
              className="bg-gray-700/50 p-8 rounded-xl backdrop-blur-sm border border-gray-600 hover:border-blue-500 transition-all duration-300 group"
            >
              <motion.div
                whileHover={{ scale: 1.1, rotate: 5 }}
                className="text-blue-400 mb-4 group-hover:text-purple-400 transition-colors duration-300"
              >
                {feature.icon}
              </motion.div>
              <h3 className="text-xl font-semibold mb-3">{feature.title}</h3>
              <p className="text-gray-300">{feature.description}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 0.8, duration: 0.8 }}
          className="mb-16 bg-gradient-to-r from-blue-500/10 to-purple-500/10 p-8 rounded-xl border border-blue-500/20"
        >
          <div className="grid md:grid-cols-2 gap-8 items-center">
            <div>
              <h3 className="text-2xl font-bold mb-4">My Journey</h3>
              <p className="text-gray-300 mb-4">
                With over 5 years of experience in web development, I've worked on diverse projects 
                ranging from e-commerce platforms to enterprise applications. My passion lies in 
                solving complex problems with elegant solutions.
              </p>
              <p className="text-gray-300">
                When I'm not coding, you'll find me exploring new technologies, contributing to 
                open-source projects, or sharing knowledge with the developer community.
              </p>
            </div>
            <div className="relative">
              <motion.div
                whileHover={{ scale: 1.05 }}
                className="relative overflow-hidden rounded-xl"
              >
                {/* Replace this src with your personal image */}
                <img
                  src="/profile/your-photo.jpg"
                  alt="Your Name - Developer"
                  className="w-full h-64 object-cover"
                  onError={(e) => {
                    // Fallback to a placeholder if your image isn't found
                    e.currentTarget.src = "https://images.pexels.com/photos/3861958/pexels-photo-3861958.jpeg";
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-gray-900/50 to-transparent"></div>
              </motion.div>
            </div>
          </div>
        </motion.div>

        {/* Certificates Section */}
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 1, duration: 0.8 }}
          className="mb-8"
        >
          <div className="text-center mb-12">
            <h3 className="text-3xl font-bold mb-4">
              <span className="bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent">
                Certifications & Achievements
              </span>
            </h3>
            <p className="text-gray-300 max-w-2xl mx-auto">
              Professional certifications that validate my expertise and commitment to continuous learning.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {certificates.map((cert, index) => (
              <motion.div
                key={cert.id}
                initial={{ opacity: 0, y: 30 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ delay: 1.2 + index * 0.1, duration: 0.6 }}
                whileHover={{ y: -10, scale: 1.02 }}
                className="bg-gray-700/50 rounded-xl overflow-hidden backdrop-blur-sm border border-gray-600 hover:border-green-500 transition-all duration-300 group"
              >
                <div className="relative overflow-hidden">
                  <img
                    src={cert.image}
                    alt={`${cert.title} Certificate`}
                    className="w-full h-48 object-cover transition-transform duration-300 group-hover:scale-110"
                    onError={(e) => {
                      // Fallback to a certificate placeholder
                      e.currentTarget.src = "https://images.pexels.com/photos/267885/pexels-photo-267885.jpeg";
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-gray-900/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <motion.a
                      href={cert.credentialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      whileHover={{ scale: 1.1 }}
                      className="bg-green-500 p-2 rounded-full text-white hover:bg-green-600 transition-colors duration-200"
                    >
                      <Award size={16} />
                    </motion.a>
                  </div>
                </div>
                
                <div className="p-6">
                  <h4 className="text-lg font-bold mb-2 group-hover:text-green-400 transition-colors duration-200">
                    {cert.title}
                  </h4>
                  <p className="text-gray-400 text-sm mb-2">{cert.issuer}</p>
                  <p className="text-gray-500 text-xs">{cert.date}</p>
                  
                  <motion.a
                    href={cert.credentialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    whileHover={{ scale: 1.05 }}
                    className="mt-4 inline-flex items-center space-x-2 text-green-400 hover:text-green-300 transition-colors duration-200 text-sm"
                  >
                    <Download size={14} />
                    <span>View Certificate</span>
                  </motion.a>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default About;