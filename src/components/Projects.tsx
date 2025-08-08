import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import { ExternalLink, Github, Filter } from 'lucide-react';

const Projects: React.FC = () => {
  const [ref, inView] = useInView({
    triggerOnce: true,
    threshold: 0.1,
  });

  const [activeFilter, setActiveFilter] = useState('All');

  const projects = [
    {
      id: 1,
      title: 'E-Commerce Platform',
      description: 'A modern e-commerce platform with real-time inventory management and secure payments.',
      image: 'https://images.pexels.com/photos/230544/pexels-photo-230544.jpeg',
      technologies: ['React', 'Node.js', 'MongoDB', 'Stripe'],
      category: 'Web App',
      github: '#',
      live: '#',
    },
    {
      id: 2,
      title: 'AI Dashboard',
      description: 'Interactive dashboard for AI model monitoring with real-time analytics and insights.',
      image: 'https://images.pexels.com/photos/590020/pexels-photo-590020.jpeg',
      technologies: ['Vue.js', 'Python', 'TensorFlow', 'D3.js'],
      category: 'Dashboard',
      github: '#',
      live: '#',
    },
    {
      id: 3,
      title: 'Mobile Banking App',
      description: 'Secure mobile banking application with biometric authentication and real-time transactions.',
      image: 'https://images.pexels.com/photos/4386431/pexels-photo-4386431.jpeg',
      technologies: ['React Native', 'Firebase', 'Blockchain'],
      category: 'Mobile',
      github: '#',
      live: '#',
    },
    {
      id: 4,
      title: 'Social Media Platform',
      description: 'Full-featured social media platform with real-time messaging and content sharing.',
      image: 'https://images.pexels.com/photos/267389/pexels-photo-267389.jpeg',
      technologies: ['Next.js', 'GraphQL', 'PostgreSQL', 'Redis'],
      category: 'Web App',
      github: '#',
      live: '#',
    },
    {
      id: 5,
      title: 'Project Management Tool',
      description: 'Collaborative project management tool with team coordination and task tracking.',
      image: 'https://images.pexels.com/photos/3184298/pexels-photo-3184298.jpeg',
      technologies: ['React', 'Express', 'MongoDB', 'Socket.io'],
      category: 'Dashboard',
      github: '#',
      live: '#',
    },
    {
      id: 6,
      title: 'Food Delivery App',
      description: 'Cross-platform food delivery app with real-time tracking and payment integration.',
      image: 'https://images.pexels.com/photos/4393021/pexels-photo-4393021.jpeg',
      technologies: ['Flutter', 'Node.js', 'PostgreSQL', 'Google Maps'],
      category: 'Mobile',
      github: '#',
      live: '#',
    },
  ];

  const categories = ['All', 'Web App', 'Mobile', 'Dashboard'];

  const filteredProjects = activeFilter === 'All' 
    ? projects 
    : projects.filter(project => project.category === activeFilter);

  return (
    <section id="projects" className="py-20 bg-gray-800/50">
      <div className="container mx-auto px-6">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 50 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            <span className="bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent">
              Featured Projects
            </span>
          </h2>
          <p className="text-xl text-gray-300 max-w-3xl mx-auto mb-8">
            A showcase of my recent work, demonstrating expertise across various technologies 
            and project types.
          </p>

          {/* Filter Buttons */}
          <div className="flex flex-wrap justify-center gap-4 mb-12">
            {categories.map((category) => (
              <motion.button
                key={category}
                onClick={() => setActiveFilter(category)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`px-6 py-2 rounded-full font-medium transition-all duration-300 ${
                  activeFilter === category
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
              >
                {category}
              </motion.button>
            ))}
          </div>
        </motion.div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeFilter}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5 }}
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-8"
          >
            {filteredProjects.map((project, index) => (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, y: 50 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ delay: index * 0.1, duration: 0.8 }}
                whileHover={{ y: -10 }}
                className="bg-gray-700/50 rounded-xl overflow-hidden backdrop-blur-sm border border-gray-600 group"
              >
                <div className="relative overflow-hidden">
                  <img
                    src={project.image}
                    alt={project.title}
                    className="w-full h-48 object-cover transition-transform duration-300 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-gray-900/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <div className="absolute top-4 right-4 flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <motion.a
                      href={project.github}
                      whileHover={{ scale: 1.1 }}
                      className="bg-gray-800/80 p-2 rounded-full text-white hover:text-blue-400 transition-colors duration-200"
                    >
                      <Github size={16} />
                    </motion.a>
                    <motion.a
                      href={project.live}
                      whileHover={{ scale: 1.1 }}
                      className="bg-gray-800/80 p-2 rounded-full text-white hover:text-blue-400 transition-colors duration-200"
                    >
                      <ExternalLink size={16} />
                    </motion.a>
                  </div>
                </div>

                <div className="p-6">
                  <h3 className="text-xl font-bold mb-2 group-hover:text-blue-400 transition-colors duration-200">
                    {project.title}
                  </h3>
                  <p className="text-gray-300 mb-4 text-sm">{project.description}</p>
                  
                  <div className="flex flex-wrap gap-2">
                    {project.technologies.map((tech) => (
                      <span
                        key={tech}
                        className="px-3 py-1 bg-blue-500/20 text-blue-300 rounded-full text-xs"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>

        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 0.8, duration: 0.8 }}
          className="text-center mt-12"
        >
          <motion.a
            href="#"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="inline-block bg-gradient-to-r from-blue-500 to-purple-600 text-white px-8 py-3 rounded-full font-semibold hover:from-blue-600 hover:to-purple-700 transition-all duration-300"
          >
            View All Projects
          </motion.a>
        </motion.div>
      </div>
    </section>
  );
};

export default Projects;