import React, { useState, useEffect } from 'react';
import LoadingSpinner from './LoadingSpinner';
import { CompassIcon, KaabaIcon } from '../Icons';
import { useLanguage } from '../contexts/LanguageContext';

type PermissionState = 'idle' | 'requesting' | 'granted' | 'denied';
type HeadingStatus = 'idle' | 'calibrating' | 'available';

const QiblaFinder: React.FC = () => {
  const [permission, setPermission] = useState<PermissionState>('idle');
  const [qiblaAngle, setQiblaAngle] = useState<number | null>(null);
  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);
  const [headingStatus, setHeadingStatus] = useState<HeadingStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const { t } = useLanguage();

  const calculateQiblaAngle = (lat: number, lon: number): number => {
    const kaabaLat = 21.4225;
    const kaabaLon = 39.8262;

    const toRadians = (deg: number) => deg * (Math.PI / 180);
    const toDegrees = (rad: number) => rad * (180 / Math.PI);

    const lat1 = toRadians(lat);
    const lon1 = toRadians(lon);
    const lat2 = toRadians(kaabaLat);
    const lon2 = toRadians(kaabaLon);

    const y = Math.sin(lon2 - lon1);
    const x = Math.cos(lat1) * Math.tan(lat2) - Math.sin(lat1) * Math.cos(lon2 - lon1);

    const bearing = toDegrees(Math.atan2(y, x));
    return (bearing + 360) % 360;
  };

  const calculateArcPath = (angle: number | null): string => {
    if (angle === null) return '';
    const r = 42, cx = 50, cy = 50;
    const startAngleRad = -90 * (Math.PI / 180);
    const endAngleRad = (angle - 90) * (Math.PI / 180);
    const startX = cx + r * Math.cos(startAngleRad);
    const startY = cy + r * Math.sin(startAngleRad);
    const endX = cx + r * Math.cos(endAngleRad);
    const endY = cy + r * Math.sin(endAngleRad);
    const largeArcFlag = angle > 180 ? 1 : 0;
    return `M ${startX} ${startY} A ${r} ${r} 0 ${largeArcFlag} 1 ${endX} ${endY}`;
  };

  const handleOrientation = (event: DeviceOrientationEvent) => {
    const heading = (event as any).webkitCompassHeading || event.alpha;
    if (heading !== null && typeof heading !== 'undefined') {
      if (headingStatus !== 'available') {
        setHeadingStatus('available');
      }
      
      // Apply smoothing to the device heading
      setDeviceHeading(prevHeading => {
        if (prevHeading === null) return heading;
        // Low-pass filter for smoothing, accounting for the 0/360 wrap-around
        const delta = heading - prevHeading;
        const shortestAngle = ((((delta + 180) % 360) + 360) % 360) - 180;
        const smoothed = prevHeading + 0.1 * shortestAngle;
        return (smoothed + 360) % 360;
      });
    }
  };

  const requestPermissions = async () => {
    setPermission('requesting');
    setError(null);

    if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
      try {
        const orientationPermission = await (DeviceOrientationEvent as any).requestPermission();
        if (orientationPermission !== 'granted') {
          setError(t.qibla_permission_denied_motion);
          setPermission('denied');
          return;
        }
      } catch (err) {
        setError(t.qibla_permission_denied_motion_failed);
        setPermission('denied');
        return;
      }
    }

    if (!navigator.geolocation) {
      setError(t.qibla_permission_denied_geolocation_unsupported);
      setPermission('denied');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setQiblaAngle(calculateQiblaAngle(latitude, longitude));
        setPermission('granted');
        setHeadingStatus('calibrating');
        window.addEventListener('deviceorientation', handleOrientation);
      },
      (err) => {
        setError(t.qibla_permission_denied_geolocation);
        setPermission('denied');
      }
    );
  };

  useEffect(() => {
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, []);

  const compassRotation = deviceHeading !== null ? -deviceHeading : 0;
  const qiblaRotation = qiblaAngle !== null ? qiblaAngle : 0;

  const renderContent = () => {
    if (permission === 'granted') {
      if (headingStatus === 'available' && qiblaAngle !== null) {
        return (
          <>
            <div className="relative w-48 h-48">
              <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10">
                <div className="w-0 h-0 border-l-8 border-l-transparent border-r-8 border-r-transparent border-t-8 border-t-emerald-500 dark:border-t-emerald-400"></div>
              </div>
              <div className="absolute inset-0 border-4 border-slate-200 dark:border-slate-600 rounded-full"></div>
              <div className="absolute inset-2 border-2 border-slate-100 dark:border-slate-700 rounded-full"></div>
              <div className="absolute top-1 left-1/2 -translate-x-1/2 text-sm font-bold text-red-500">N</div>
              <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-sm text-slate-500 dark:text-slate-400">S</div>
              <div className="absolute left-1 top-1/2 -translate-y-1/2 text-sm text-slate-500 dark:text-slate-400">W</div>
              <div className="absolute right-1 top-1/2 -translate-y-1/2 text-sm text-slate-500 dark:text-slate-400">E</div>
              <div className="w-full h-full transition-transform duration-100 ease-linear" style={{ transform: `rotate(${compassRotation}deg)` }}>
                <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full">
                  <path d={calculateArcPath(qiblaAngle)} stroke="rgba(16, 185, 129, 0.4)" strokeWidth="6" fill="none" strokeLinecap="round" />
                </svg>
                <div className="absolute left-1/2 top-1/2 w-1 h-20 -mt-20 -ml-0.5 bg-red-500 origin-bottom rounded-t-full"></div>
                <div className="absolute left-1/2 top-1/2 w-1 h-8 -ml-0.5 bg-slate-500 dark:bg-slate-400 origin-top rounded-b-full" style={{ transform: 'rotate(180deg)' }}></div>
                <div className="absolute inset-0 flex items-center justify-center" style={{ transform: `rotate(${qiblaRotation}deg)`}}>
                  <KaabaIcon className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
                </div>
              </div>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 bg-slate-500 rounded-full border-2 border-white dark:border-slate-900"></div>
            </div>
            <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-4">
              {t.qibla_align_instruction}
            </p>
          </>
        );
      }
      return (
        <div className="text-center">
            <LoadingSpinner />
            <p className="mt-4 text-slate-500 dark:text-slate-400">{t.qibla_calibrating}</p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">{t.qibla_calibrate_instruction}</p>
        </div>
      );
    }
    return (
      <div className="text-center">
        {error && <p className="text-red-500 dark:text-red-400 mb-4">{error}</p>}
        <button
          onClick={requestPermissions}
          disabled={permission === 'requesting'}
          className="bg-emerald-600 text-white px-6 py-2 rounded-lg disabled:bg-slate-400 dark:disabled:bg-slate-600 disabled:cursor-not-allowed hover:bg-emerald-500 transition-colors"
        >
          {permission === 'requesting' ? t.qibla_requesting_button : t.qibla_find_button}
        </button>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-4">{t.qibla_permission_note}</p>
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-slate-800/60 p-6 rounded-xl border border-slate-200 dark:border-emerald-800/50 shadow-md">
      <div className="flex items-center mb-4">
        <CompassIcon className="h-6 w-6 text-emerald-600 dark:text-emerald-400 mr-3" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.qibla_title}</h2>
      </div>
      <div className="flex flex-col items-center justify-center min-h-[16rem]">
        {renderContent()}
      </div>
    </div>
  );
};

export default QiblaFinder;