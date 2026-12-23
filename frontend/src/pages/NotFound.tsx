import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import ThemeToggle from '../components/ThemeToggle';
import { useSeo } from '../seo/useSeo';

const NotFound: React.FC = () => {
  const location = useLocation();

  useSeo({
    title: 'Page not found · Michiel Kamphuis',
    description: 'This page does not exist.',
    path: location.pathname,
    noindex: true,
  });

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-4xl font-bold mb-4 dark:text-white">Page not found</h1>
        <p className="text-lg text-gray-700 dark:text-gray-300 mb-8">
          The page you are looking for does not exist.
        </p>
        <Link
          to="/"
          className="px-6 py-3 rounded-lg transition-colors text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700"
        >
          Go to the home page
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
