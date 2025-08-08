import React from 'react';
import { motion } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import { Calendar, MapPin, Award } from 'lucide-react';

const Experience: React.FC = () => {
  const [ref, inView] = useInView({
    triggerOnce: true,
    threshold: 0.1,
  });

  const experiences = [
    {
      title: 'Senior Full Stack Developer',
      company: 'TechCorp Solutions',
      location: 'San Francisco, CA',
      duration: '2022 - Present',
      description: [
        'Led development of microservices architecture serving 1M+ users',
        'Mentored junior developers and conducted code reviews',
        'Implemented CI/CD pipelines reducing deployment time by 60%',
        'Collaborated with cross-functional teams on product strategy',
      ],
      technologies: ['React', 'Node.js', 'AWS', 'Docker', 'GraphQL'],
    },
    {
      title: 'Full Stack Developer',
      company: 'StartupHub',
      location: 'Austin, TX',
      duration: '2020 - 2022',
      description: [
        'Built and maintained multiple client applications from concept to deployment',
        'Optimized application performance resulting in 40% faster load times',
        'Integrated third-party APIs and payment systems',
        'Participated in agile development processes and sprint planning',
      ],
      technologies: ['Vue.js', 'Python', 'PostgreSQL', 'Heroku'],
    },
    {
      title: 'Frontend Developer',
      company: 'WebStudio Pro',
      location: 'Remote',
      duration: '2019 - 2020',
      description: [
        'Developed responsive web applications for various industries',
        'Collaborated with designers to implement pixel-perfect UIs',
        'Maintained and updated legacy codebases',
        'Conducted user testing and implemented feedback',
      ],
      technologies: ['React', 'TypeScript', 'Sass', 'Jest'],
    },
  ];

  const achievements = [
    { icon: <Award size={24} />, title: 'Best Developer Award', year: '2023' },
    { icon: <Award size={24} />, title: 'Innovation Excellence', year: '2022' },
    { icon: <Award size={24} />, title: 'Team Player Recognition', year: '2021' },
  ];

  return (
    <section id="experience" className="py-20">
      <div className="container mx-auto px-6">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 50 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            <span className="bg-gradient-to-r from-orange-400 to-red-500 bg-clip-text text-transparent">
              Professional Experience
            </span>
          </h2>
          <p className="text-xl text-gray-300 max-w-3xl mx-auto">
            My journey through various roles and companies, building expertise and 
            contributing to innovative projects.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Experience Timeline */}
          <div className="lg:col-span-2">
            <div className="space-y-8">
              {experiences.map((exp, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -50 }}
                  animate={inView ? { opacity: 1, x: 0 } : {}}
                  transition={{ delay: index * 0.2, duration: 0.8 }}
                  className="relative"
                >
                  <div className="bg-gray-800/50 p-8 rounded-xl backdrop-blur-sm border border-gray-700 hover:border-blue-500 transition-all duration-300">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-4">
                      <div>
                        <h3 className="text-xl font-bold text-blue-400 mb-1">{exp.title}</h3>
                        <h4 className="text-lg font-semibold mb-2">{exp.company}</h4>
                      </div>
                      <div className="flex flex-col md:items-end space-y-1">
                        <div className="flex items-center text-gray-400">
                          <Calendar size={16} className="mr-2" />
                          {exp.duration}
                        </div>
                        <div className="flex items-center text-gray-400">
                          <MapPin size={16} className="mr-2" />
                          {exp.location}
                        </div>
                      </div>
                    </div>

                    <ul className="space-y-2 mb-6">
                      {exp.description.map((item, i) => (
                        <li key={i} className="text-gray-300 flex">
                          <span className="text-blue-400 mr-2">•</span>
                          {item}
                        </li>
                      ))}
                    </ul>

                    <div className="flex flex-wrap gap-2">
                      {exp.technologies.map((tech) => (
                        <span
                          key={tech}
                          className="px-3 py-1 bg-purple-500/20 text-purple-300 rounded-full text-sm"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Timeline connector */}
                  {index < experiences.length - 1 && (
                    <div className="absolute left-8 -bottom-4 w-0.5 h-8 bg-gradient-to-b from-blue-500 to-purple-500" />
                  )}
                </motion.div>
              ))}
            </div>
          </div>

          {/* Achievements Sidebar */}
          <div className="lg:col-span-1">
            <motion.div
              initial={{ opacity: 0, x: 50 }}
              animate={inView ? { opacity: 1, x: 0 } : {}}
              transition={{ delay: 0.4, duration: 0.8 }}
              className="bg-gradient-to-br from-blue-500/10 to-purple-500/10 p-8 rounded-xl border border-blue-500/20 sticky top-24"
            >
              <h3 className="text-2xl font-bold mb-6 text-center">Achievements</h3>
              <div className="space-y-6">
                {achievements.map((achievement, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 20 }}
                    animate={inView ? { opacity: 1, y: 0 } : {}}
                    transition={{ delay: 0.6 + index * 0.1, duration: 0.6 }}
                    className="flex items-center space-x-4 p-4 bg-gray-800/50 rounded-lg"
                  >
                    <div className="text-yellow-400">{achievement.icon}</div>
                    <div>
                      <h4 className="font-semibold">{achievement.title}</h4>
                      <p className="text-gray-400 text-sm">{achievement.year}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ delay: 1, duration: 0.6 }}
                className="mt-8 text-center"
              >
                <div className="text-3xl font-bold text-blue-400 mb-2">5+</div>
                <div className="text-gray-300">Years of Experience</div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Experience;