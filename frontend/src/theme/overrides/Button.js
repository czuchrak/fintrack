// ----------------------------------------------------------------------

export default function Button(theme) {
  return {
    MuiButton: {
      styleOverrides: {
        root: {
          '&:hover': {
            boxShadow: 'none'
          }
        },
        sizeLarge: {
          height: 48
        }
      },
      variants: [
        {
          props: { variant: 'contained', color: 'inherit' },
          style: {
            color: theme.palette.grey[800],
            boxShadow: theme.customShadows.z8,
            '&:hover': {
              backgroundColor: theme.palette.grey[400]
            }
          }
        },
        {
          props: { variant: 'contained', color: 'primary' },
          style: {
            boxShadow: theme.customShadows.primary
          }
        },
        {
          props: { variant: 'contained', color: 'secondary' },
          style: {
            boxShadow: theme.customShadows.secondary
          }
        },
        {
          props: { variant: 'outlined', color: 'inherit' },
          style: {
            border: `1px solid ${theme.palette.grey[500_32]}`,
            '&:hover': {
              backgroundColor: theme.palette.action.hover
            }
          }
        },
        {
          props: { variant: 'text', color: 'inherit' },
          style: {
            '&:hover': {
              backgroundColor: theme.palette.action.hover
            }
          }
        }
      ]
    }
  };
}
