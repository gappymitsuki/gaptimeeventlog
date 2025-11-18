export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center">
          <h1 className="text-5xl font-bold text-gray-900 mb-4">
            Welcome to Gappy
          </h1>
          <p className="text-xl text-gray-600 mb-8">
            Discover amazing 15-120 minute activities for tourists in Japan
          </p>
          <div className="bg-white rounded-lg shadow-lg p-8 max-w-2xl mx-auto">
            <h2 className="text-2xl font-semibold mb-4">Event Logging System</h2>
            <p className="text-gray-600">
              The event logging API is available at <code className="bg-gray-100 px-2 py-1 rounded">/api/events</code>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
