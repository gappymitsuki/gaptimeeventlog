import Link from 'next/link';

export default function Home() {
  return (
    <div className="max-w-4xl">
      <h2 className="text-3xl font-bold text-gray-900 mb-6">
        Welcome to Gappy Admin Dashboard
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link
          href="/analytics/gap-time"
          className="bg-white rounded-lg shadow-md p-6 border border-gray-200 hover:shadow-lg transition-shadow"
        >
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            Gap-time Analytics
          </h3>
          <p className="text-gray-600">
            View detailed analytics about user behavior, activity performance,
            and conversion metrics.
          </p>
        </Link>

        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200 opacity-50">
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            Partner Management
          </h3>
          <p className="text-gray-600">Coming soon...</p>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200 opacity-50">
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            Activity Management
          </h3>
          <p className="text-gray-600">Coming soon...</p>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200 opacity-50">
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            User Insights
          </h3>
          <p className="text-gray-600">Coming soon...</p>
        </div>
      </div>
    </div>
  );
}
