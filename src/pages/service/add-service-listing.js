import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import Swal from 'sweetalert2';
import { useRouter } from 'next/router';
import AddServiceListing from '@/components/services/AddServiceListing';
import AgentDashboard from '@/components/dashboard/AgentDashboard';
import MainApi from '@/util/MainApi';
import { getServiceEligibility } from '@/util/serviceEligibility.mjs';

function AddServiceListingPage() {
    const router = useRouter();
    const [status, setStatus] = useState({ loading: true, allowed: false, message: '' });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        async function checkEligibility() {
            try {
                const response = await MainApi.get('/vendor/dashboard-context', { suppressAuthRedirect: true });
                if (response.data?.success === false) throw new Error(response.data.message || 'Unable to check your account status.');
                const eligibility = getServiceEligibility(response.data);
                if (!active) return;
                setStatus({ loading: false, ...eligibility });
                if (!eligibility.allowed) {
                    const result = await Swal.fire({ icon: 'warning', title: 'Unable to add service', text: eligibility.message, confirmButtonColor: '#f79f03' });
                    if (active && result.isConfirmed && eligibility.redirectPath) await router.push(eligibility.redirectPath);
                }
            } catch (error) {
                if (active) setStatus({ loading: false, allowed: false, message: error?.response?.data?.message || error?.message || 'Unable to check your account status.' });
            }
        }
        checkEligibility();
        return () => { active = false; };
    }, [attempt, router]);

    return (
        <div>
            <AgentDashboard>
                {status.loading ? <Box sx={{ p: 3 }}><CircularProgress size={24} /></Box> : status.allowed ? <AddServiceListing /> : (
                    <Box sx={{ p: 3 }}>
                        <Alert severity="warning" sx={{ whiteSpace: 'pre-line', mb: 2 }}>{status.message}</Alert>
                        <Button onClick={() => { setStatus({ loading: true, allowed: false, message: '' }); setAttempt((value) => value + 1); }}>Check again</Button>
                    </Box>
                )}
            </AgentDashboard>
        </div>
    );
}

export default AddServiceListingPage;
