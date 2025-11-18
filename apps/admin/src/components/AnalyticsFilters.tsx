'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';

export interface FilterValues {
  dateRange: '7' | '30' | 'custom';
  startDate?: string;
  endDate?: string;
  areaCode?: string;
  partnerId?: string;
}

interface AnalyticsFiltersProps {
  areas: string[];
  partners: { id: string; name: string }[];
}

export function AnalyticsFilters({ areas, partners }: AnalyticsFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [dateRange, setDateRange] = useState(searchParams.get('dateRange') || '7');
  const [startDate, setStartDate] = useState(searchParams.get('startDate') || '');
  const [endDate, setEndDate] = useState(searchParams.get('endDate') || '');
  const [areaCode, setAreaCode] = useState(searchParams.get('areaCode') || '');
  const [partnerId, setPartnerId] = useState(searchParams.get('partnerId') || '');

  const applyFilters = () => {
    const params = new URLSearchParams();

    params.set('dateRange', dateRange);
    if (dateRange === 'custom' && startDate) params.set('startDate', startDate);
    if (dateRange === 'custom' && endDate) params.set('endDate', endDate);
    if (areaCode) params.set('areaCode', areaCode);
    if (partnerId) params.set('partnerId', partnerId);

    router.push(`?${params.toString()}`);
  };

  const resetFilters = () => {
    setDateRange('7');
    setStartDate('');
    setEndDate('');
    setAreaCode('');
    setPartnerId('');
    router.push('/analytics/gap-time');
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-8">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Filters</h3>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Date Range */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Date Range
          </label>
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="custom">Custom Range</option>
          </select>
        </div>

        {/* Start Date (if custom) */}
        {dateRange === 'custom' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        )}

        {/* End Date (if custom) */}
        {dateRange === 'custom' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        )}

        {/* Area Filter */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Area
          </label>
          <select
            value={areaCode}
            onChange={(e) => setAreaCode(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Areas</option>
            {areas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>

        {/* Partner Filter */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Partner
          </label>
          <select
            value={partnerId}
            onChange={(e) => setPartnerId(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Partners</option>
            {partners.map((partner) => (
              <option key={partner.id} value={partner.id}>
                {partner.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3 mt-4">
        <button
          onClick={applyFilters}
          className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          Apply Filters
        </button>
        <button
          onClick={resetFilters}
          className="px-6 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-400"
        >
          Reset
        </button>
      </div>
    </div>
  );
}
