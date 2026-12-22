'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
    Box,
    Paper,
    Typography,
    TextField,
    Button,
    Divider,
    CircularProgress,
    Alert,
    InputAdornment,
    FormControlLabel,
    Switch,
} from '@mui/material';
import {
    Save as SaveIcon,
    Add as AddIcon,
    Category as CategoryIcon,
    Edit as EditIcon,
} from '@mui/icons-material';
import { styled } from '@mui/material/styles';
import { useRouter } from 'next/router';
import Swal from 'sweetalert2';
import MainApi from '@/util/MainApi';

// Styled components
const StyledPaper = styled(Paper)(({ theme }) => ({
    padding: theme.spacing(2.5),
    width: '100%',
    borderRadius: '8px',
    boxShadow: 'none',
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
}));

const SectionHeader = styled(Typography)(({ theme }) => ({
    fontWeight: 600,
    color: '#1e293b',
    fontSize: '16px',
    marginBottom: theme.spacing(2),
}));

// Constants
const SERVICE_CATEGORIES_ENDPOINT = '/super-admin/service-categories';
const UPDATE_CATEGORY_ENDPOINT = '/super-admin/service-categories';


// Main Component
const EditService = () => {
    const router = useRouter();
    const categoryId = typeof router.query.id === 'string' ? router.query.id : ''; 

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [fetchError, setFetchError] = useState('');
    const [isEditMode, setIsEditMode] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        categoryName: '',
        description: '',
        isActive: true,
    });

    const [services, setServices] = useState([]);
    const [newService, setNewService] = useState('');
    const [serviceErrors, setServiceErrors] = useState('');


    // Validation errors
    const [errors, setErrors] = useState({
        categoryName: '',
        description: '',
    });

    // Fetch category details
    const fetchCategoryDetails = useCallback(async () => {
        if (!categoryId) {
            setIsEditMode(false);
            return;
        }

        setLoading(true);
        setFetchError('');
        try {
            const response = await MainApi.get(`${SERVICE_CATEGORIES_ENDPOINT}/${encodeURIComponent(categoryId)}`);
            if (response?.data?.success === false) throw new Error(response.data.message || 'Unable to load category details.');
            const result = response?.data?.data ?? response?.data ?? {};
            const data = result.category ?? result;

            setFormData({
                categoryName: data.name || '',
                description: data.description || '',
                isActive: data.isActive ?? true,
            });

            // Set services from the category
            if (data.services && Array.isArray(data.services)) {
                setServices(data.services.map(service => ({
                    id: service.id,
                    name: service.name || service.serviceName || '',
                    description: service.description || '',
                    isActive: service.isActive ?? true,
                    isNew: false,
                })));
            } else {
                setServices([]);
            }

            setIsEditMode(true);
        } catch (error) {
            setFetchError(error?.response?.data?.message || error?.message || 'Unable to load category details.');
        } finally {
            setLoading(false);
        }
    }, [categoryId]);

    useEffect(() => {
        queueMicrotask(fetchCategoryDetails);
    }, [fetchCategoryDetails]);

    // Handle form field changes
    const handleChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        if (errors[field]) {
            setErrors(prev => ({ ...prev, [field]: '' }));
        }
    };

    // Handle service CRUD operations
    const handleAddService = () => {
        const serviceName = newService.trim();
        if (!serviceName) {
            setServiceErrors('Service name cannot be empty');
            return;
        }

        // Check for duplicate
        if (services.some(s => s.name.toLowerCase() === serviceName.toLowerCase())) {
            setServiceErrors('Service already exists in this category');
            return;
        }

        const newServiceObj = {
            id: `temp_${Date.now()}`,
            name: serviceName,
            description: '',
            isActive: true,
            isNew: true,
        };

        setServices(prev => [...prev, newServiceObj]);
        setNewService('');
        setServiceErrors('');
    };

    const handleRemoveService = (index) => {
        setServices((current) => current.filter((_, i) => i !== index));
    };

    const handleUpdateService = (index, field, value) => {
        const updatedServices = [...services];
        updatedServices[index][field] = value;
        setServices(updatedServices);
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleAddService();
        }
    };

    // Validate form
    const validateForm = () => {
        const newErrors = {};
        let isValid = true;

        if (!formData.categoryName.trim()) {
            newErrors.categoryName = 'Category name is required';
            isValid = false;
        }

        if (services.some((service) => !service.name.trim())) {
            setServiceErrors('Every service must have a name.');
            isValid = false;
        } else if (services.length === 0) {
            setServiceErrors('At least one service is required');
            isValid = false;
        } else {
            setServiceErrors('');
        }

        setErrors(newErrors);
        return isValid;
    };

    // Prepare payload for PATCH
    const preparePatchPayload = () => {
        const payload = {
            name: formData.categoryName.trim(),
            description: formData.description.trim(),
            isActive: formData.isActive,
        };

        // Prepare services data
        const servicesPayload = services.map(service => {
            const serviceData = {
                name: service.name,
                description: service.description || '',
                isActive: service.isActive,
            };

            // If it's an existing service (has numeric ID), include the ID
            if (service.id && !String(service.id).startsWith('temp_') && !service.isNew) {
                serviceData.id = service.id;
            }

            return serviceData;
        });

        // Include existing and newly added services.
        if (servicesPayload.length > 0) {
            payload.services = servicesPayload;
        }

        return payload;
    };

    // Handle submit with PATCH
    const handleSubmit = async () => {
        if (!validateForm()) return;

        setSaving(true);
        try {
            const payload = preparePatchPayload();
            let response;
            let successMessage = '';

            if (isEditMode && categoryId) {
                // Update existing category using PATCH
                response = await MainApi.patch(`${UPDATE_CATEGORY_ENDPOINT}/${encodeURIComponent(categoryId)}`, payload);
                successMessage = 'Category updated successfully!';
            } else {
                // Create new category using POST
                response = await MainApi.post(SERVICE_CATEGORIES_ENDPOINT, payload);
                successMessage = 'Category created successfully!';
            }

            if (response?.data?.success === false) throw new Error(response.data.message || 'Failed to save category.');
            await Swal.fire({
                icon: 'success',
                title: isEditMode ? 'Updated!' : 'Created!',
                text: successMessage,
                confirmButtonColor: '#f79f03',
            });
            router.push('/service/categories');

        } catch (error) {
            const errorMsg = error?.response?.data?.message || error?.message || 'Failed to save category.';
            await Swal.fire({
                icon: 'error',
                title: 'Error',
                text: errorMsg,
                confirmButtonColor: '#f79f03',
            });
        } finally {
            setSaving(false);
        }
    };

    // Handle cancel
    const handleCancel = () => {
        router.push('/service/categories');
    };

    // Render loading state
    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
                <CircularProgress />
                <Typography sx={{ ml: 2 }}>Loading category details...</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ width: '100%', p: 0 }}>
            <StyledPaper>
                {/* Header */}
                <Box sx={{ pb: 1.25, mb: 2.5, borderBottom: '1px solid #e2e8f0' }}>
                    <Typography variant="h6" sx={{ fontSize: 18, fontWeight: 700, color: '#1e293b' }}>
                        {isEditMode ? 'Edit Service Category' : 'Create Service Category'}
                    </Typography>
                </Box>

                {fetchError && (
                    <Alert severity="error" sx={{ mb: 3 }} onClose={() => setFetchError('')}>
                        {fetchError}
                    </Alert>
                )}

                {/* Category Information Section */}
                <Box sx={{ mb: 3 }}>
                    <SectionHeader>Category Information</SectionHeader>
                    <Divider sx={{ mb: 2 }} />

                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
                            gap: 2.5,
                            width: '100%',
                        }}
                    >
                        <Box>
                            <TextField
                                fullWidth
                                size="small"
                                label="Category Name"
                                value={formData.categoryName}
                                onChange={(e) => handleChange('categoryName', e.target.value)}
                                error={!!errors.categoryName}
                                helperText={errors.categoryName || `${formData.categoryName.length}/50 characters`}
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <CategoryIcon sx={{ color: '#94a3b8', fontSize: 18 }} />
                                        </InputAdornment>
                                    ),
                                }}
                            />
                        </Box>
                        <Box>
                            <TextField
                                fullWidth
                                size="small"
                                label="Description"
                                value={formData.description}
                                onChange={(e) => handleChange('description', e.target.value)}
                                placeholder="Brief description of the service category"
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <EditIcon sx={{ color: '#94a3b8', fontSize: 18 }} />
                                        </InputAdornment>
                                    ),
                                }}
                            />
                        </Box>
                    </Box>
                </Box>

                <FormControlLabel sx={{ mb: 2 }} control={<Switch checked={formData.isActive} onChange={(event) => handleChange('isActive', event.target.checked)} />} label="Category active" />

                {/* Services Section */}
                <Box>
                    <SectionHeader>Services</SectionHeader>
                    <Divider sx={{ mb: 3 }} />

                    {/* Add Service Input */}
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) auto' }, gap: 1, mb: 2 }}>
                        <TextField
                            fullWidth
                            size="small"
                            placeholder="Enter service name"
                            value={newService}
                            onChange={(e) => {
                                setNewService(e.target.value);
                                setServiceErrors('');
                            }}
                            onKeyPress={handleKeyPress}
                            error={!!serviceErrors}
                            helperText={serviceErrors}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <AddIcon sx={{ color: '#94a3b8', fontSize: 18 }} />
                                    </InputAdornment>
                                ),
                            }}
                        />
                        <Button
                            variant="contained"
                            onClick={handleAddService}
                            sx={{
                                bgcolor: '#f79f03',
                                '&:hover': { bgcolor: '#e08a02' },
                                textTransform: 'none',
                                whiteSpace: 'nowrap',
                                minWidth: '120px',
                            }}
                            startIcon={<AddIcon />}
                        >
                            Add Service
                        </Button>
                    </Box>

                    {services.length > 0 ? (
                        <Box sx={{ display: 'grid', gap: 1.5 }}>
                            {services.map((service, index) => <Box key={service.id || index} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 2fr auto auto' }, gap: 1, alignItems: 'center' }}>
                                <TextField size="small" label="Service name" value={service.name} onChange={(event) => handleUpdateService(index, 'name', event.target.value)} required />
                                <TextField size="small" label="Description" value={service.description} onChange={(event) => handleUpdateService(index, 'description', event.target.value)} />
                                <FormControlLabel control={<Switch checked={service.isActive} onChange={(event) => handleUpdateService(index, 'isActive', event.target.checked)} />} label="Active" />
                                {service.isNew && <Button size="small" onClick={() => handleRemoveService(index)}>Remove</Button>}
                            </Box>)}
                            <Typography variant="caption" color="text.secondary">To delete an existing service, use Delete Service in the category list.</Typography>
                        </Box>
                    ) : (
                        <Box
                            sx={{
                                border: '1px dashed #cbd5e1',
                                borderRadius: '8px',
                                p: 2,
                                textAlign: 'center',
                            }}
                        >
                            <Typography variant="body2" color="textSecondary">
                                No services added yet. Type a service name and click Add Service.
                            </Typography>
                        </Box>
                    )}

                    {services.length > 0 && (
                        <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1 }}>
                            {services.length} service(s) added
                        </Typography>
                    )}
                </Box>

                {/* Bottom Actions */}
                <Box sx={{ mt: 3, pt: 2, borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                    <Button
                        variant="outlined"
                        onClick={handleCancel}
                        disabled={saving}
                        sx={{ textTransform: 'none' }}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleSubmit}
                        disabled={saving || !!fetchError || !isEditMode}
                        startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                        sx={{
                            bgcolor: '#f79f03',
                            '&:hover': { bgcolor: '#e08a02' },
                            textTransform: 'none',
                        }}
                    >
                        {saving ? 'Saving...' : isEditMode ? 'Update Category' : 'Create Category'}
                    </Button>
                </Box>
            </StyledPaper>
        </Box>
    );
};

export default EditService;
