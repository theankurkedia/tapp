import { createContext } from 'react';
import { realtime, RealtimeApi } from '../realtime';

const RealtimeContext = createContext<RealtimeApi>(realtime);

export default RealtimeContext;
